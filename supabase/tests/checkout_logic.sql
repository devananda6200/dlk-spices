-- Shared transaction tests. No RLS claims in standalone mode.
update public.product_variants set selling_price_paise = 5000, is_active = true where id = '30000000-0000-4000-8000-000000000001';
update public.inventory set quantity_on_hand = 10 where variant_id = '30000000-0000-4000-8000-000000000001';
create temporary table checkout_payload as select '{"items":[{"productId":"20000000-0000-4000-8000-000000000001","weight":"100g","quantity":2}],"shipping":"standard","expectedTotal":16000,"address":{"name":"Test Customer","phone":"9876543210","email":"test@example.com","address":"Test Street 1","city":"Kochi","pincode":"682001","state":"Kerala","landmark":""}}'::jsonb as data;
create temporary table version_before_reservation as select updated_at from public.products where id = '20000000-0000-4000-8000-000000000001';
create temporary table checkout_result as select public.prepare_checkout('10000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000001',data,'rzp_test_123') as data from checkout_payload;
select pg_temp.check_assert((select quantity_on_hand = 8 from public.inventory where variant_id = '30000000-0000-4000-8000-000000000001'), 'checkout reserves stock');
select pg_temp.check_assert((select p.updated_at > b.updated_at from public.products p cross join version_before_reservation b where p.id = '20000000-0000-4000-8000-000000000001'), 'reservation invalidates stale admin stock snapshot');
select pg_temp.check_assert((select total_paise = 16000 and subtotal_paise = 10000 and shipping_paise = 6000 from public.orders where id = (select (data->>'id')::uuid from checkout_result)), 'database prices integer paise');
select pg_temp.check_assert((select public.prepare_checkout('10000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000001',data,'rzp_test_123')->>'created' = 'false' from checkout_payload), 'idempotent request reuses order');
select pg_temp.check_assert((select quantity_on_hand = 8 from public.inventory where variant_id = '30000000-0000-4000-8000-000000000001'), 'idempotent retry does not reserve twice');
select pg_temp.expect_error($q$select public.prepare_checkout('10000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000001',jsonb_set(data,'{items,0,quantity}','1'),'rzp_test_123') from checkout_payload$q$, '22023', 'idempotency payload mismatch');
select pg_temp.expect_error($q$select public.prepare_checkout('10000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000002',jsonb_set(data,'{expectedTotal}','1'),'rzp_test_123') from checkout_payload$q$, 'P0001', 'client cannot set payable amount');
select pg_temp.expect_error($q$select public.prepare_checkout('10000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000002',jsonb_set(data,'{items,0,productId}','"20000000-0000-4000-8000-000000000002"'),'rzp_test_123') from checkout_payload$q$, 'P0001', 'draft product cannot be purchased');
select pg_temp.expect_error($q$select public.prepare_checkout('10000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000002',jsonb_set(data,'{items,0,quantity}','9'),'rzp_test_123') from checkout_payload$q$, 'P0001', 'insufficient stock rolls back');
select pg_temp.expect_error($q$select public.prepare_checkout('10000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000002',jsonb_set(data,'{items,0,quantity}','2.5'),'rzp_test_123') from checkout_payload$q$, '22023', 'fractional quantity rejected');
select pg_temp.check_assert((select count(*) = 1 from public.orders), 'failed checkouts leave no partial orders');
select pg_temp.expect_error($q$select public.record_checkout_payment((data->>'id')::uuid,null,'pay_test1',16000,'INR',0,null) from checkout_result$q$, '22023', 'payment requires a bound provider order');
update public.orders set razorpay_order_id = 'order_test1' where id = (select (data->>'id')::uuid from checkout_result);
select pg_temp.expect_error($q$select public.record_checkout_payment((data->>'id')::uuid,'order_wrong','pay_test1',16000,'INR',0,'evt_bad') from checkout_result$q$, '22023', 'payment must match stored gateway order');
select pg_temp.expect_error($q$select public.record_checkout_payment((data->>'id')::uuid,'order_test1','pay_test1',1,'INR',0,'evt_bad') from checkout_result$q$, '22023', 'payment amount tampering');
select pg_temp.expect_error($q$select public.record_checkout_payment((data->>'id')::uuid,'order_test1','pay_test1',16000,'USD',0,'evt_bad') from checkout_result$q$, '22023', 'payment currency tampering');
select pg_temp.check_assert((select public.record_checkout_payment((data->>'id')::uuid,'order_test1','pay_test1',16000,'INR',0,'evt_1') = 'paid' from checkout_result), 'captured payment commits reservation');
select public.record_checkout_payment((data->>'id')::uuid,'order_test1','pay_test1',16000,'INR',0,'evt_1') from checkout_result;
select public.record_checkout_payment((data->>'id')::uuid,'order_test1','pay_test1',16000,'INR',0,'evt_2') from checkout_result;
select pg_temp.check_assert((select quantity_on_hand = 8 from public.inventory where variant_id = '30000000-0000-4000-8000-000000000001'), 'duplicate webhook and browser callbacks do not deduct stock twice');
select pg_temp.check_assert((select count(*) = 2 from public.payment_events), 'webhook event IDs deduplicated');
select pg_temp.expect_error($q$select public.record_checkout_payment((data->>'id')::uuid,'order_test1','pay_other',16000,'INR',0,'evt_bad') from checkout_result$q$, '22023', 'different payment cannot overwrite capture');
select pg_temp.check_assert((select public.record_checkout_payment((data->>'id')::uuid,'order_test1','pay_test1',16000,'INR',8000,'evt_refund1') = 'payment_review' from checkout_result), 'partial refund requires review');
select pg_temp.check_assert((select public.record_checkout_payment((data->>'id')::uuid,'order_test1','pay_test1',16000,'INR',16000,'evt_refund2') = 'refunded' from checkout_result), 'full refund recorded');
select pg_temp.check_assert((select public.record_checkout_payment((data->>'id')::uuid,'order_test1','pay_test1',16000,'INR',0,'evt_late') = 'refunded' from checkout_result), 'old captured event cannot downgrade refund');

create temporary table checkout_expired as select public.prepare_checkout('10000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000002',data,'rzp_test_123') as data from checkout_payload;
update public.orders set expires_at = now() - interval '1 minute', razorpay_order_id = 'order_test2' where id = (select (data->>'id')::uuid from checkout_expired);
select pg_temp.check_assert(public.expire_checkout_orders() = 1, 'unpaid reservation expires');
select pg_temp.check_assert(public.expire_checkout_orders() = 0, 'reservation released only once');
select pg_temp.check_assert((select quantity_on_hand = 8 from public.inventory where variant_id = '30000000-0000-4000-8000-000000000001'), 'expiration restores stock');
select pg_temp.check_assert((select public.record_checkout_payment((data->>'id')::uuid,'order_test2','pay_test2',16000,'INR',0,'evt_latecapture') = 'payment_review' from checkout_expired), 'late captured payment cannot oversell released stock');
select pg_temp.check_assert((select public.record_checkout_payment((data->>'id')::uuid,'order_test2','pay_test2',16000,'INR',0,'evt_latecapture2') = 'payment_review' from checkout_expired), 'late capture review cannot become fulfillable on retry');
select pg_temp.check_assert((select quantity_on_hand = 8 from public.inventory where variant_id = '30000000-0000-4000-8000-000000000001'), 'late payment leaves available inventory unchanged');

-- Shipping threshold and express fees are priced independently of the browser.
create temporary table checkout_free as select public.prepare_checkout('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000003',jsonb_set(jsonb_set(data,'{expectedTotal}','100000'),'{items,0,quantity}','20'),'rzp_test_123') as data from checkout_payload where false;
update public.inventory set quantity_on_hand = 100 where variant_id = '30000000-0000-4000-8000-000000000001';
insert into checkout_free select public.prepare_checkout('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000003',jsonb_set(jsonb_set(data,'{expectedTotal}','100000'),'{items,0,quantity}','20'),'rzp_test_123') from checkout_payload;
select pg_temp.check_assert((select shipping_paise = 0 and total_paise = 100000 from public.orders where id = (select (data->>'id')::uuid from checkout_free)), 'standard shipping free at threshold');
select public.prepare_checkout('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000004',jsonb_set(jsonb_set(data,'{shipping}','"express"'),'{expectedTotal}','22000'),'rzp_test_123') from checkout_payload;
select public.prepare_checkout('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000005',data,'rzp_test_123') from checkout_payload;
select pg_temp.expect_error($q$select public.prepare_checkout('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000006',data,'rzp_test_123') from checkout_payload$q$, 'P0001', 'durable pending checkout rate limit');
