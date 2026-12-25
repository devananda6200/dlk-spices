\ir checkout_logic.sql
set local role anon;
select pg_temp.expect_error($q$select * from public.orders$q$, '42501', 'anonymous cannot read orders');
select pg_temp.expect_error($q$select public.expire_checkout_orders()$q$, '42501', 'anonymous cannot release reservations');
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select pg_temp.check_assert((select count(*) = 2 from public.orders), 'customer reads only own orders');
select pg_temp.check_assert((select count(*) = 2 from public.order_items), 'customer reads only own order lines');
select pg_temp.expect_error($q$update public.orders set status = 'paid'$q$, '42501', 'customer cannot forge payment');
select pg_temp.expect_error($q$insert into public.order_items(order_id,variant_id,product_id,name,weight,unit_price_paise,quantity) values(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),'Fake','100g',1,1)$q$, '42501', 'customer cannot insert order items');
select pg_temp.expect_error($q$select public.prepare_checkout(null,null,'{}','rzp_test_123')$q$, '42501', 'customer cannot call pricing RPC with arbitrary ownership');
select pg_temp.expect_error($q$select public.record_checkout_payment(gen_random_uuid(),'order_fake','pay_fake',1,'INR',0,null)$q$, '42501', 'customer cannot call capture RPC');
select pg_temp.expect_error($q$select * from public.payment_events$q$, '42501', 'customer cannot read webhook ledger');
reset role;
set local role service_role;
select pg_temp.check_assert(public.expire_checkout_orders() >= 0, 'service role may expire orders');
select pg_temp.check_assert((select count(*) = 5 from public.orders), 'trusted service can read all orders');
reset role;
