-- Apply after checkout_payments. Prevent stock configuration from making the
-- global expiration job fail when it restores pending reservations.
do $$
begin
  if exists (
    select 1 from public.inventory i left join (
      select oi.variant_id,sum(oi.quantity) as held from public.order_items oi
        join public.orders o on o.id = oi.order_id where o.status = 'awaiting_payment' group by oi.variant_id
    ) r on r.variant_id = i.variant_id
    where i.quantity_on_hand::bigint + coalesce(r.held,0) > 1000000
  ) then
    raise exception using errcode = '23514', message = 'Reconcile available stock and pending reservations above the inventory limit before applying this migration';
  end if;
end;
$$;

create index order_items_variant_lookup on public.order_items(variant_id);

create function public.check_available_stock_capacity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare held bigint;
begin
  select coalesce(sum(oi.quantity),0) into held
    from public.order_items oi join public.orders o on o.id = oi.order_id
    where oi.variant_id = new.variant_id and o.status = 'awaiting_payment';
  if new.quantity_on_hand::bigint + held > 1000000 then
    raise exception using errcode = '23514', message = 'Available stock plus pending reservations exceeds the stock limit';
  end if;
  return new;
end;
$$;
revoke all on function public.check_available_stock_capacity() from public,anon,authenticated;
create trigger inventory_available_capacity before insert or update of quantity_on_hand on public.inventory
  for each row execute function public.check_available_stock_capacity();

create or replace function public.expire_checkout_orders(p_limit integer default 100) returns integer
language plpgsql security definer set search_path = '' as $$
declare o record; item record; released integer := 0;
begin
  perform pg_advisory_xact_lock(872501);
  for o in select id from public.orders where status = 'awaiting_payment' and expires_at <= now()
    order by expires_at limit greatest(1,least(p_limit,500)) for update
  loop
    -- Remove this hold from the capacity calculation before restoring its stock.
    -- Both changes are atomic: an error rolls back the whole transaction.
    update public.orders set status = 'expired' where id = o.id;
    for item in select variant_id,quantity from public.order_items where order_id = o.id order by variant_id loop
      update public.inventory set quantity_on_hand = quantity_on_hand + item.quantity where variant_id = item.variant_id;
    end loop;
    released := released + 1;
  end loop;
  return released;
end;
$$;
revoke all on function public.expire_checkout_orders(integer) from public,anon,authenticated;
grant execute on function public.expire_checkout_orders(integer) to service_role;
