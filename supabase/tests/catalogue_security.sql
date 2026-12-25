\ir catalogue_fixtures.sql

set local role anon;
select pg_temp.check_assert(not public.is_catalogue_admin(), 'anonymous is not admin');
select pg_temp.check_assert((select count(*) = 1 from public.products where slug like 'security-test-%'), 'anonymous sees live product only');
select pg_temp.check_assert((select count(*) = 1 from public.product_variants), 'anonymous cannot see draft variants');
select pg_temp.check_assert((select count(*) = 1 from public.inventory), 'anonymous cannot see draft stock');
select pg_temp.expect_error($q$insert into public.categories(slug,name_en,name_ml) values ('unauthorized','Bad','Bad')$q$, '42501', 'anonymous category write');
select pg_temp.expect_error($q$select public.save_catalogue_product(null,null,'{}')$q$, '42501', 'anonymous RPC');
select pg_temp.expect_error($q$insert into storage.objects(bucket_id,name) values ('product-images','products/40000000-0000-4000-8000-000000000001.png')$q$, '42501', 'anonymous cannot upload images');

reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated","app_metadata":{"role":"admin"},"user_metadata":{"role":"admin"}}', true);
set local role authenticated;
select pg_temp.check_assert(not public.is_catalogue_admin(), 'old claims and editable metadata do not grant membership');
select pg_temp.check_assert((select count(*) = 0 from public.products where slug = 'security-test-draft'), 'ordinary account cannot see drafts');
select pg_temp.expect_error($q$insert into public.catalogue_admins(user_id) values ('10000000-0000-4000-8000-000000000002')$q$, '42501', 'customer cannot promote self');
select pg_temp.expect_error($q$insert into public.products(slug,category_id,name_en,name_ml) select 'bad',id,'Bad','Bad' from public.categories limit 1$q$, '42501', 'customer cannot insert products');
with changed as (update public.products set name_en = 'Tampered' where slug = 'security-test-live' returning id)
  select pg_temp.check_assert(count(*) = 0, 'customer cannot update live products') from changed;
with changed as (update public.inventory set quantity_on_hand = 999 returning variant_id)
  select pg_temp.check_assert(count(*) = 0, 'customer cannot alter stock') from changed;
select pg_temp.expect_error($q$select public.save_catalogue_product(null,null,'{}')$q$, '42501', 'customer RPC');
select pg_temp.check_assert((select count(*) = 0 from public.catalogue_audit_log), 'customer cannot read audit trail');
select pg_temp.expect_error($q$insert into storage.objects(bucket_id,name) values ('product-images','products/40000000-0000-4000-8000-000000000001.png')$q$, '42501', 'customer cannot upload images');

reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select pg_temp.check_assert(public.is_catalogue_admin(), 'member is admin without metadata claims');
select pg_temp.check_assert((select count(*) = 1 from public.products where slug = 'security-test-draft'), 'admin reads drafts');
select pg_temp.check_assert((select count(*) = 2 from public.inventory), 'admin reads draft inventory');
insert into storage.objects(bucket_id,name) values ('product-images','products/40000000-0000-4000-8000-000000000001.png');
select pg_temp.check_assert((select count(*) = 1 from storage.objects), 'admin can read image metadata');
select pg_temp.expect_error($q$insert into storage.objects(bucket_id,name) values ('private-files','products/40000000-0000-4000-8000-000000000002.png')$q$, '42501', 'image policy cannot write other buckets');
select pg_temp.expect_error($q$insert into storage.objects(bucket_id,name) values ('product-images','products/script.svg')$q$, '42501', 'image paths reject SVG and arbitrary filenames');
with changed as (update storage.objects set name = 'overwritten.png' returning id)
  select pg_temp.check_assert(count(*) = 0, 'admin cannot overwrite existing photos') from changed;

\ir catalogue_writes.sql

select pg_temp.expect_error($q$delete from public.products where slug = 'security-test-live'$q$, '42501', 'hard deletes unavailable to admin API roles');
select pg_temp.expect_error($q$delete from public.catalogue_audit_log$q$, '42501', 'audit cannot be erased by admin');

reset role;
delete from public.catalogue_admins where user_id = '10000000-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.check_assert(not public.is_catalogue_admin(), 'membership revocation immediate without token refresh');
select pg_temp.check_assert((select count(*) = 0 from storage.objects), 'revoked admin cannot list image metadata');
select pg_temp.expect_error($q$insert into storage.objects(bucket_id,name) values ('product-images','products/40000000-0000-4000-8000-000000000003.png')$q$, '42501', 'revoked admin cannot upload images');
select pg_temp.expect_error($q$select public.save_catalogue_product(null,null,'{}')$q$, '42501', 'revoked admin cannot save');
reset role;
\ir checkout_security.sql
\ir payment_hardening.sql
rollback;
select 'DATABASE_SECURITY_TESTS_PASSED';
