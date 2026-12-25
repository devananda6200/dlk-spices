-- Run only in a disposable test database. scripts/test_database.py provides a minimal Auth harness.
begin;
create function pg_temp.check_assert(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'Assertion failed: %', label; end if;
end;
$$;
create function pg_temp.expect_error(query text, expected_code text, label text) returns void language plpgsql as $$
begin
  begin
    execute query;
  exception when others then
    if sqlstate = expected_code then return; end if;
    raise exception 'Wrong error for %: expected %, got % (%)', label, expected_code, sqlstate, sqlerrm;
  end;
  raise exception 'Expected error was not raised: %', label;
end;
$$;

insert into auth.users(id) values ('10000000-0000-4000-8000-000000000001'), ('10000000-0000-4000-8000-000000000002');
insert into public.catalogue_admins(user_id) values ('10000000-0000-4000-8000-000000000001');
insert into public.products(id, slug, category_id, name_en, name_ml, is_active)
select '20000000-0000-4000-8000-000000000001', 'security-test-live', id, 'Live', 'ലൈവ്', true from public.categories where slug = 'whole-spices';
insert into public.products(id, slug, category_id, name_en, name_ml, is_active)
select '20000000-0000-4000-8000-000000000002', 'security-test-draft', id, 'Draft', 'ഡ്രാഫ്റ്റ്', false from public.categories where slug = 'whole-spices';
insert into public.product_variants(id, product_id, weight_label, mrp_paise, selling_price_paise, is_active) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '100g', 6000, 5000, true),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', '100g', 6000, 5000, true);
insert into public.inventory(variant_id, quantity_on_hand) values
  ('30000000-0000-4000-8000-000000000001', 10), ('30000000-0000-4000-8000-000000000002', 20);

