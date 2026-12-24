create extension if not exists pgcrypto;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_en text not null,
  name_ml text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category_id uuid not null references public.categories(id),
  name_en text not null,
  name_ml text not null,
  description_en text,
  description_ml text,
  search_terms text[] not null default '{}',
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_names_not_blank check (btrim(name_en) <> '' and btrim(name_ml) <> '')
);

create index if not exists products_name_en_search_idx on public.products using gin (to_tsvector('simple', name_en));
create index if not exists products_name_ml_search_idx on public.products using gin (to_tsvector('simple', name_ml));
create index if not exists products_search_terms_idx on public.products using gin (search_terms);

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  weight_label text not null,
  packaging_label text,
  mrp_paise integer,
  selling_price_paise integer,
  is_active boolean not null default false,
  unique nulls not distinct (product_id, weight_label, packaging_label),
  constraint product_variants_prices_nonnegative check (
    (mrp_paise is null or mrp_paise >= 0) and
    (selling_price_paise is null or selling_price_paise >= 0)
  )
);

create table if not exists public.inventory (
  variant_id uuid primary key references public.product_variants(id) on delete cascade,
  quantity_on_hand integer not null default 0 check (quantity_on_hand >= 0),
  updated_at timestamptz not null default now()
);

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.inventory enable row level security;

create policy "public can view active catalogue"
  on public.products for select using (is_active);
create policy "public can view active variants"
  on public.product_variants for select using (
    is_active and exists (select 1 from public.products where id = product_id and is_active)
  );
create policy "public can view categories"
  on public.categories for select using (true);

-- The application sets app_metadata.role through a trusted server action.
create policy "catalogue admins manage categories"
  on public.categories for all using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'))
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));
create policy "catalogue admins manage products"
  on public.products for all using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'))
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));
create policy "catalogue admins manage variants"
  on public.product_variants for all using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'))
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));
create policy "catalogue admins manage inventory"
  on public.inventory for all using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'))
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));

insert into public.categories (slug, name_en, name_ml) values
  ('whole-spices', 'Whole Spices', 'മുഴു സുഗന്ധവ്യഞ്ജനങ്ങൾ'),
  ('kerala-specialities', 'Kerala Specialities', 'കേരള സ്പെഷ്യൽ')
on conflict (slug) do update set name_en = excluded.name_en, name_ml = excluded.name_ml;

insert into public.products (slug, category_id, name_en, name_ml, description_en, description_ml, search_terms, is_active)
select seed.slug, category.id, seed.name_en, seed.name_ml, null, null, seed.search_terms, false
from (
  values
    ('dry-ginger-chukku', 'kerala-specialities', 'Dry Ginger (Chukku)', 'ചുക്ക്', array['Dry Ginger', 'Chukku', 'ചുക്ക്']),
    ('cardamom-elam', 'whole-spices', 'Cardamom (Elam)', 'ഏലം', array['Cardamom', 'Elam', 'ഏലം']),
    ('tamarind-valan-puli', 'kerala-specialities', 'Tamarind (Valan Puli)', 'വാളൻപുളി', array['Tamarind', 'Valan Puli', 'വാളൻപുളി', 'വാളൻ പുളി']),
    ('malabar-tamarind-kudampuli', 'kerala-specialities', 'Malabar Tamarind (Kudampuli)', 'കുടംപുളി', array['Malabar Tamarind', 'Kudampuli', 'Kudam Puli', 'കുടംപുളി']),
    ('black-pepper-kurumulaku', 'whole-spices', 'Black Pepper (Kurumulaku)', 'കുരുമുളക്', array['Black Pepper', 'Kurumulaku', 'കുരുമുളക്'])
) as seed(slug, category_slug, name_en, name_ml, search_terms)
join public.categories category on category.slug = seed.category_slug
on conflict (slug) do update set
  category_id = excluded.category_id,
  name_en = excluded.name_en,
  name_ml = excluded.name_ml,
  search_terms = excluded.search_terms;
