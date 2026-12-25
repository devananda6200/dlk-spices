-- Standalone PostgreSQL bypasses RLS. This suite checks schema and write logic only.
\ir catalogue_fixtures.sql
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select pg_temp.check_assert(not public.is_catalogue_admin(), 'customer membership denied');
select pg_temp.expect_error($q$select public.save_catalogue_product(null,null,'{}')$q$, '42501', 'customer RPC denied');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select pg_temp.check_assert(public.is_catalogue_admin(), 'admin membership checked');
\ir catalogue_writes.sql
delete from public.catalogue_admins where user_id = '10000000-0000-4000-8000-000000000001';
select pg_temp.check_assert(not public.is_catalogue_admin(), 'membership revocation immediate');
select pg_temp.expect_error($q$select public.save_catalogue_product(null,null,'{}')$q$, '42501', 'revoked admin RPC denied');
\ir checkout_logic.sql
\ir payment_hardening.sql
rollback;
select 'DATABASE_LOGIC_TESTS_PASSED';
