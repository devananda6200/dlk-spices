create temporary table payload as select jsonb_build_object(
  'slug','security-test-live','category_id',category_id,'name_en','Updated Pepper','name_ml','കുരുമുളക്',
  'description_en','','description_ml','','short_description_en','','short_description_ml','',
  'spice_type','Pepper','images',jsonb_build_array('/images/products/kurumulaku.png'),
  'search_terms',jsonb_build_array('Kurumulaku'),'tags',jsonb_build_array('kerala'),
  'ingredients','','usage','[]'::jsonb,'storage','','packaging','','origin','','is_active',true,
  'variants',jsonb_build_array(jsonb_build_object('id','30000000-0000-4000-8000-000000000001','weight_label','100g',
    'packaging_label','Pouch','mrp_paise',6000,'selling_price_paise',4999,'quantity_on_hand',7,'is_active',true))
) as data, updated_at as original_version from public.products where slug = 'security-test-live';

select public.save_catalogue_product('20000000-0000-4000-8000-000000000001', original_version, data) from payload;
select pg_temp.check_assert((select name_en = 'Updated Pepper' from public.products where slug = 'security-test-live'), 'product saved');
select pg_temp.check_assert((select selling_price_paise = 4999 from public.product_variants where id = '30000000-0000-4000-8000-000000000001'), 'exact integer price saved');
select pg_temp.check_assert((select quantity_on_hand = 7 from public.inventory where variant_id = '30000000-0000-4000-8000-000000000001'), 'stock saved');
select pg_temp.check_assert((select count(*) >= 3 from public.catalogue_audit_log where actor_id = '10000000-0000-4000-8000-000000000001'), 'audit attributes changes to admin');
select pg_temp.expect_error($q$select public.save_catalogue_product('20000000-0000-4000-8000-000000000001', original_version, data) from payload$q$, '40001', 'stale save rejected');
update payload set original_version = (select updated_at from public.products where slug = 'security-test-live');

select pg_temp.expect_error($q$select public.save_catalogue_product('20000000-0000-4000-8000-000000000001', original_version,
  jsonb_set(jsonb_set(data,'{name_en}','"Must roll back"'),'{variants,0,id}','"30000000-0000-4000-8000-000000000002"')) from payload$q$, '22023', 'variant ownership');
select pg_temp.check_assert((select name_en = 'Updated Pepper' from public.products where slug = 'security-test-live'), 'ownership failure rolls back entire save');
select pg_temp.expect_error($q$select public.save_catalogue_product('20000000-0000-4000-8000-000000000001', original_version,
  jsonb_set(jsonb_set(data,'{name_en}','"Must roll back"'),'{variants,0,selling_price_paise}','99999')) from payload$q$, '23514', 'database enforces price constraints');
select pg_temp.check_assert((select name_en = 'Updated Pepper' from public.products where slug = 'security-test-live'), 'invalid price rolls back entire save');

select public.save_catalogue_product('20000000-0000-4000-8000-000000000001', original_version, jsonb_set(data,'{variants}','[]')) from payload;
select pg_temp.check_assert((select not is_active from public.product_variants where id = '30000000-0000-4000-8000-000000000001'), 'removed variant is deactivated');

create temporary table created_product as select public.save_catalogue_product(null, null,
  jsonb_set(jsonb_set(data, '{slug}', '"security-test-created"'), '{variants}',
    '[{"weight_label":"250g","packaging_label":"Pouch","mrp_paise":12000,"selling_price_paise":9999,"quantity_on_hand":3,"is_active":true}]')) as id from payload;
select pg_temp.check_assert((select count(*) = 1 from public.product_variants where product_id = (select id from created_product)), 'new variant created');
select pg_temp.check_assert((select quantity_on_hand = 3 from public.inventory where variant_id = (select id from public.product_variants where product_id = (select id from created_product))), 'new inventory created');
select pg_temp.expect_error($q$select public.save_catalogue_product(null, null,
  jsonb_set(jsonb_set(data, '{slug}', '"security-test-must-not-exist"'), '{variants,0,id}', '"30000000-0000-4000-8000-000000000002"')) from payload$q$, '22023', 'invalid new product rolls back');
select pg_temp.check_assert((select count(*) = 0 from public.products where slug = 'security-test-must-not-exist'), 'failed creation leaves no product');
