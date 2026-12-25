-- Pending reservations must not let an admin set available stock so high that
-- releasing reservations breaks the inventory maximum and blocks all checkout RPCs.
select pg_temp.expect_error($q$update public.inventory set quantity_on_hand = 1000000 where variant_id = '30000000-0000-4000-8000-000000000001'$q$, '23514', 'available stock plus reservations must fit inventory limit');
update public.inventory set quantity_on_hand = 999976 where variant_id = '30000000-0000-4000-8000-000000000001';
update public.orders set expires_at = now() - interval '1 minute' where status = 'awaiting_payment';
select pg_temp.check_assert(public.expire_checkout_orders() = 3, 'release reservations at inventory capacity');
select pg_temp.check_assert((select quantity_on_hand = 1000000 from public.inventory where variant_id = '30000000-0000-4000-8000-000000000001'), 'expiration never loses stock at capacity');
select pg_temp.check_assert(public.expire_checkout_orders() = 0, 'capacity releases remain idempotent');
