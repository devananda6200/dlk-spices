-- Catalogue phase 1. Apply after the two existing migrations.
-- Membership is managed only through a trusted database connection, never by signup metadata.
create table public.catalogue_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.catalogue_admins enable row level security;
revoke all on public.catalogue_admins from anon, authenticated;
grant select on public.catalogue_admins to authenticated;
create policy "members can read own catalogue membership" on public.catalogue_admins
  for select to authenticated using (user_id = (select auth.uid()));

create function public.is_catalogue_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.catalogue_admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_catalogue_admin() from public;
grant execute on function public.is_catalogue_admin() to anon, authenticated;

alter table public.categories
  add column description text not null default '',
  add column image_url text not null default '/images/hero.png';
alter table public.products
  add column short_description_en text not null default '',
  add column short_description_ml text not null default '',
  add column spice_type text not null default '',
  add column images text[] not null default '{}',
  add column tags text[] not null default '{}',
  add column ingredients text not null default '',
  add column usage text[] not null default '{}',
  add column storage text not null default '',
  add column packaging text not null default '',
  add column origin text not null default '',
  add constraint products_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 100),
  add constraint products_content_limits check (
    length(name_en) <= 200 and length(name_ml) <= 200 and
    length(coalesce(description_en, '')) <= 10000 and length(coalesce(description_ml, '')) <= 10000 and
    length(short_description_en) <= 500 and length(short_description_ml) <= 500 and
    cardinality(images) <= 8 and cardinality(search_terms) <= 30 and cardinality(usage) <= 20
  ),
  add constraint products_known_tags check (tags <@ array['bestseller','new','trending','offer','kerala']::text[]);

alter table public.product_variants
  add constraint variants_weight_not_blank check (btrim(weight_label) <> '' and length(weight_label) <= 30),
  add constraint variants_price_order check (
    (selling_price_paise is null or selling_price_paise <= 100000000) and
    (mrp_paise is null or mrp_paise <= 100000000) and
    (selling_price_paise is null or mrp_paise is null or selling_price_paise <= mrp_paise)
  ),
  add constraint active_variants_have_prices check (
    not is_active or (selling_price_paise is not null and selling_price_paise > 0 and mrp_paise is not null)
  );
-- Cart identities currently use product + weight; packaging cannot introduce ambiguous variants.
create unique index variants_unique_weight_idx on public.product_variants(product_id, lower(btrim(weight_label)));
alter table public.inventory add constraint inventory_max_quantity check (quantity_on_hand <= 1000000);

-- Replace the earlier JWT-metadata policies. Revocation of membership now takes effect immediately.
do $$
declare p record;
begin
  for p in select tablename, policyname from pg_policies
    where schemaname = 'public' and tablename in ('categories','products','product_variants','inventory')
      and (policyname like 'catalogue admins %' or policyname like 'public can view %')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end;
$$;

revoke all on public.categories, public.products, public.product_variants, public.inventory from anon, authenticated;
grant select on public.categories, public.products, public.product_variants, public.inventory to anon, authenticated;
grant insert, update on public.categories, public.products, public.product_variants, public.inventory to authenticated;

create policy "public categories" on public.categories for select to anon, authenticated using (true);
create policy "public active products" on public.products for select to anon, authenticated using (is_active);
create policy "public active variants" on public.product_variants for select to anon, authenticated using (
  is_active and exists (select 1 from public.products p where p.id = product_id and p.is_active)
);
create policy "public active stock" on public.inventory for select to anon, authenticated using (
  exists (select 1 from public.product_variants v join public.products p on p.id = v.product_id
    where v.id = variant_id and v.is_active and p.is_active)
);

do $$
declare t text;
begin
  foreach t in array array['categories','products','product_variants','inventory'] loop
    execute format('create policy "admins read catalogue" on public.%I for select to authenticated using ((select public.is_catalogue_admin()))', t);
    execute format('create policy "admins insert catalogue" on public.%I for insert to authenticated with check ((select public.is_catalogue_admin()))', t);
    execute format('create policy "admins update catalogue" on public.%I for update to authenticated using ((select public.is_catalogue_admin())) with check ((select public.is_catalogue_admin()))', t);
  end loop;
end;
$$;

create table public.catalogue_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  table_name text not null,
  record_id text not null,
  operation text not null,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);
alter table public.catalogue_audit_log enable row level security;
revoke all on public.catalogue_audit_log from anon, authenticated;
grant select on public.catalogue_audit_log to authenticated;
create policy "admins read catalogue audit" on public.catalogue_audit_log for select to authenticated
  using ((select public.is_catalogue_admin()));

create function public.audit_catalogue_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.catalogue_audit_log(actor_id, table_name, record_id, operation, before_data, after_data)
  values (auth.uid(), tg_table_name, coalesce(to_jsonb(new)->>'id', to_jsonb(new)->>'variant_id'), tg_op,
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end, to_jsonb(new));
  return new;
end;
$$;
revoke all on function public.audit_catalogue_change() from public, anon, authenticated;

create function public.touch_catalogue_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke all on function public.touch_catalogue_updated_at() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['categories','products','product_variants','inventory'] loop
    execute format('create trigger audit_catalogue after insert or update on public.%I for each row execute function public.audit_catalogue_change()', t);
  end loop;
  foreach t in array array['categories','products','inventory'] loop
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_catalogue_updated_at()', t);
  end loop;
end;
$$;

-- One transaction for product, variants and stock. Uses caller permissions and RLS throughout.
create function public.save_catalogue_product(p_id uuid, p_expected_updated_at timestamptz, p_data jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  result_id uuid;
  variant_data jsonb;
  variant_id uuid;
  kept_ids uuid[] := '{}';
begin
  if not public.is_catalogue_admin() then
    raise exception 'Catalogue admin access required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_data) <> 'object' or jsonb_typeof(p_data->'variants') <> 'array'
    or jsonb_array_length(p_data->'variants') > 20 then
    raise exception 'Invalid product payload' using errcode = '22023';
  end if;
  if p_id is not null then
    select id into result_id from public.products
      where id = p_id and updated_at = p_expected_updated_at for update;
    if not found then raise exception 'Product changed; reload before saving' using errcode = '40001'; end if;
  else
    insert into public.products(slug, category_id, name_en, name_ml)
      values (p_data->>'slug', (p_data->>'category_id')::uuid, p_data->>'name_en', p_data->>'name_ml') returning id into result_id;
  end if;

  update public.products set
    slug = p_data->>'slug', category_id = (p_data->>'category_id')::uuid,
    name_en = p_data->>'name_en', name_ml = p_data->>'name_ml',
    description_en = p_data->>'description_en', description_ml = p_data->>'description_ml',
    short_description_en = p_data->>'short_description_en', short_description_ml = p_data->>'short_description_ml',
    spice_type = p_data->>'spice_type', images = array(select jsonb_array_elements_text(p_data->'images')),
    search_terms = array(select jsonb_array_elements_text(p_data->'search_terms')),
    tags = array(select jsonb_array_elements_text(p_data->'tags')),
    ingredients = p_data->>'ingredients', usage = array(select jsonb_array_elements_text(p_data->'usage')),
    storage = p_data->>'storage', packaging = p_data->>'packaging', origin = p_data->>'origin',
    is_active = (p_data->>'is_active')::boolean
    where id = result_id;

  for variant_data in select value from jsonb_array_elements(p_data->'variants') loop
    variant_id := (variant_data->>'id')::uuid;
    if variant_id is not null then
      if not exists (select 1 from public.product_variants v where v.id = variant_id and v.product_id = result_id) then
        raise exception 'Variant does not belong to this product' using errcode = '22023';
      end if;
      update public.product_variants set
        weight_label = variant_data->>'weight_label', packaging_label = variant_data->>'packaging_label',
        mrp_paise = (variant_data->>'mrp_paise')::integer, selling_price_paise = (variant_data->>'selling_price_paise')::integer,
        is_active = (variant_data->>'is_active')::boolean where id = variant_id;
    else
      insert into public.product_variants(product_id, weight_label, packaging_label, mrp_paise, selling_price_paise, is_active)
      values (result_id, variant_data->>'weight_label', variant_data->>'packaging_label',
        (variant_data->>'mrp_paise')::integer, (variant_data->>'selling_price_paise')::integer,
        (variant_data->>'is_active')::boolean) returning id into variant_id;
    end if;
    kept_ids := array_append(kept_ids, variant_id);
    insert into public.inventory(variant_id, quantity_on_hand)
      values (variant_id, (variant_data->>'quantity_on_hand')::integer)
      on conflict on constraint inventory_pkey do update set quantity_on_hand = excluded.quantity_on_hand;
  end loop;
  -- Retain variant IDs for future order references. Removal means deactivation, never deletion.
  update public.product_variants set is_active = false where product_id = result_id and not (id = any(kept_ids)) and is_active;
  return result_id;
end;
$$;
revoke all on function public.save_catalogue_product(uuid, timestamptz, jsonb) from public, anon;
grant execute on function public.save_catalogue_product(uuid, timestamptz, jsonb) to authenticated;

insert into public.categories(slug, name_en, name_ml, description, image_url) values
  ('whole-spices', 'Whole Spices', 'മുഴു സുഗന്ധവ്യഞ്ജനങ്ങൾ', 'Whole spices', '/images/products/kurumulaku.png'),
  ('chilli-powders', 'Chilli Powders', 'മുളകുപൊടി', 'Chilli powders', '/images/products/chilli-powder.png'),
  ('spice-powders', 'Spice Powders', 'മസാലപ്പൊടികൾ', 'Ground spices', '/images/products/turmeric.png'),
  ('curry-masalas', 'Curry Masalas', 'കറി മസാലകൾ', 'Curry blends', '/images/products/chicken-masala.png'),
  ('blended-seasonings', 'Blended Seasonings', 'മിശ്രിത മസാലകൾ', 'Seasoning blends', '/images/products/garam-masala.png'),
  ('kerala-specialities', 'Kerala Specialities', 'കേരള സ്പെഷ്യൽ', 'Kerala essentials', '/images/products/kudam-puli.png'),
  ('seeds-herbs', 'Seeds & Herbs', 'വിത്തുകളും ഇലകളും', 'Seeds and herbs', '/images/products/fennel.png')
on conflict (slug) do update set
  description = case when public.categories.description = '' then excluded.description else public.categories.description end,
  image_url = case when public.categories.image_url = '/images/hero.png' then excluded.image_url else public.categories.image_url end;
