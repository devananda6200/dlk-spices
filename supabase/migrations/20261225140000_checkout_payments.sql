-- Apply once after the catalogue migrations. Payment writes are server-only.
-- Reservations must invalidate an admin editor's product version so an old stock
-- snapshot cannot overwrite a more recent reservation/release.
create function public.touch_product_on_inventory_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.products set updated_at = clock_timestamp()
    where id = (select product_id from public.product_variants where id = new.variant_id);
  return new;
end;
$$;
revoke all on function public.touch_product_on_inventory_change() from public,anon,authenticated;
create trigger inventory_changes_product_version after insert or update on public.inventory
  for each row execute function public.touch_product_on_inventory_change();

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  request_id uuid not null,
  request_payload jsonb not null,
  shipping_address jsonb not null,
  shipping_method text not null check (shipping_method in ('standard','express')),
  subtotal_paise bigint not null check (subtotal_paise > 0),
  shipping_paise integer not null check (shipping_paise in (0,6000,12000)),
  total_paise bigint not null check (total_paise between 100 and 50000000),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null default 'awaiting_payment' check (status in ('awaiting_payment','paid','expired','payment_review','refunded')),
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  payment_key_id text not null,
  amount_refunded bigint not null default 0 check (amount_refunded >= 0),
  inventory_committed boolean not null default false,
  expires_at timestamptz not null default now() + interval '15 minutes',
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  last_checked_at timestamptz not null default '-infinity',
  unique(user_id,request_id),
  check (total_paise = subtotal_paise + shipping_paise)
);
create index orders_customer_created on public.orders(user_id,created_at desc);
create index orders_expiry on public.orders(expires_at) where status = 'awaiting_payment';
create table public.order_items (
  order_id uuid not null references public.orders(id),
  variant_id uuid not null references public.product_variants(id),
  product_id uuid not null references public.products(id),
  name text not null,
  weight text not null,
  unit_price_paise integer not null check (unit_price_paise > 0),
  quantity integer not null check (quantity between 1 and 20),
  primary key(order_id,variant_id)
);
create table public.payment_events (
  event_id text primary key,
  payment_id text not null,
  order_id uuid not null references public.orders(id),
  processed_at timestamptz not null default now()
);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payment_events enable row level security;
revoke all on public.orders, public.order_items, public.payment_events from public, anon, authenticated;
grant select on public.orders, public.order_items to authenticated;
grant all on public.orders, public.order_items, public.payment_events to service_role;
create policy "customers read own orders" on public.orders for select to authenticated using (user_id = (select auth.uid()));
create policy "customers read own order items" on public.order_items for select to authenticated using (
  exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
);

-- quantity_on_hand represents stock currently available to sell. Reservation removes it;
-- expiration restores it. Capturing an on-time payment commits the existing reservation.
create function public.expire_checkout_orders(p_limit integer default 100) returns integer
language plpgsql security definer set search_path = '' as $$
declare o record; item record; released integer := 0;
begin
  perform pg_advisory_xact_lock(872501);
  for o in select id from public.orders where status = 'awaiting_payment' and expires_at <= now()
    order by expires_at limit greatest(1,least(p_limit,500)) for update
  loop
    for item in select variant_id,quantity from public.order_items where order_id = o.id order by variant_id loop
      update public.inventory set quantity_on_hand = quantity_on_hand + item.quantity where variant_id = item.variant_id;
    end loop;
    update public.orders set status = 'expired' where id = o.id;
    released := released + 1;
  end loop;
  return released;
end;
$$;

create function public.prepare_checkout(p_user_id uuid, p_request_id uuid, p_payload jsonb, p_key_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  existing public.orders; order_id uuid := gen_random_uuid(); item jsonb; v record;
  subtotal bigint := 0; shipping integer; total bigint; qty integer;
begin
  perform pg_advisory_xact_lock(872501);
  perform public.expire_checkout_orders();
  if p_user_id is null or p_request_id is null or p_key_id !~ '^rzp_(test|live)_[A-Za-z0-9]+$' then
    raise exception using errcode = '22023', message = 'Invalid checkout';
  end if;
  select * into existing from public.orders where user_id = p_user_id and request_id = p_request_id;
  if found then
    if existing.request_payload <> p_payload or existing.payment_key_id <> p_key_id then
      raise exception using errcode = '22023', message = 'Idempotency key reused for different input';
    end if;
    return jsonb_build_object('id',existing.id,'created',false);
  end if;
  if (select count(*) from public.orders where user_id = p_user_id and created_at > now() - interval '10 minutes') >= 5
    or (select count(*) from public.orders where user_id = p_user_id and status = 'awaiting_payment') >= 3 then
    raise exception using errcode = 'P0001', message = 'checkout_rate_limit';
  end if;
  if jsonb_typeof(p_payload->'items') is distinct from 'array'
    or jsonb_array_length(p_payload->'items') not between 1 and 30
    or p_payload->>'shipping' not in ('standard','express') then
    raise exception using errcode = '22023', message = 'Invalid checkout items';
  end if;
  if (select count(*) from jsonb_array_elements(p_payload->'items')) <>
     (select count(distinct (x->>'productId',x->>'weight')) from jsonb_array_elements(p_payload->'items') x) then
    raise exception using errcode = '22023', message = 'Duplicate checkout items';
  end if;
  -- Lock and price active variants from the database; client price fields are never used.
  for item in select x from jsonb_array_elements(p_payload->'items') x order by x->>'productId',x->>'weight' loop
    if jsonb_typeof(item->'quantity') is distinct from 'number' or item->>'quantity' !~ '^[0-9]+$' then
      raise exception using errcode = '22023', message = 'Invalid quantity';
    end if;
    qty := (item->>'quantity')::integer;
    if qty not between 1 and 20 then raise exception using errcode = '22023', message = 'Invalid quantity'; end if;
    select pv.id,pv.selling_price_paise,i.quantity_on_hand into v
      from public.product_variants pv join public.products p on p.id = pv.product_id
      join public.inventory i on i.variant_id = pv.id
      where p.id = (item->>'productId')::uuid and pv.weight_label = item->>'weight'
        and p.is_active and pv.is_active and pv.selling_price_paise > 0
      for update of i for share of pv,p;
    if not found or v.quantity_on_hand < qty then
      raise exception using errcode = 'P0001', message = 'checkout_stock_unavailable';
    end if;
    subtotal := subtotal + v.selling_price_paise::bigint * qty;
  end loop;
  shipping := case when p_payload->>'shipping' = 'express' then 12000 when subtotal >= 99900 then 0 else 6000 end;
  total := subtotal + shipping;
  if total not between 100 and 50000000 then raise exception using errcode = '22023', message = 'Order amount exceeds limit'; end if;
  if (p_payload->>'expectedTotal')::bigint is distinct from total then
    raise exception using errcode = 'P0001', message = 'checkout_price_changed';
  end if;
  insert into public.orders(id,user_id,request_id,request_payload,shipping_address,shipping_method,subtotal_paise,shipping_paise,total_paise,payment_key_id)
    values (order_id,p_user_id,p_request_id,p_payload,p_payload->'address',p_payload->>'shipping',subtotal,shipping,total,p_key_id);
  for item in select x from jsonb_array_elements(p_payload->'items') x order by x->>'productId',x->>'weight' loop
    select pv.id,pv.product_id,pv.weight_label,pv.selling_price_paise,p.name_en into v
      from public.product_variants pv join public.products p on p.id = pv.product_id
      where p.id = (item->>'productId')::uuid and pv.weight_label = item->>'weight';
    qty := (item->>'quantity')::integer;
    update public.inventory set quantity_on_hand = quantity_on_hand - qty where variant_id = v.id;
    insert into public.order_items(order_id,variant_id,product_id,name,weight,unit_price_paise,quantity)
      values(order_id,v.id,v.product_id,v.name_en,v.weight_label,v.selling_price_paise,qty);
  end loop;
  return jsonb_build_object('id',order_id,'created',true);
end;
$$;

-- Only the trusted server may call this after fetching capture/refund status from Razorpay.
create function public.record_checkout_payment(p_order_id uuid, p_provider_order text, p_payment_id text,
  p_amount bigint, p_currency text, p_refunded bigint default 0, p_event_id text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare o public.orders; committed boolean; next_status text; refunded bigint;
begin
  perform pg_advisory_xact_lock(872501);
  perform public.expire_checkout_orders();
  select * into o from public.orders where id = p_order_id for update;
  if not found or p_provider_order is null or p_provider_order !~ '^order_[A-Za-z0-9]+$'
    or p_payment_id is null or o.razorpay_order_id is distinct from p_provider_order
    or o.total_paise is distinct from p_amount or p_currency is distinct from 'INR'
    or p_payment_id !~ '^pay_[A-Za-z0-9]+$' or p_refunded not between 0 and p_amount then
    raise exception using errcode = '22023', message = 'Payment does not match stored order';
  end if;
  if o.razorpay_payment_id is not null and o.razorpay_payment_id <> p_payment_id then
    raise exception using errcode = '22023', message = 'Different payment already recorded';
  end if;
  if p_event_id is not null then
    insert into public.payment_events(event_id,payment_id,order_id) values(p_event_id,p_payment_id,o.id) on conflict do nothing;
    if not found then return o.status; end if;
  end if;
  committed := o.inventory_committed or o.status = 'awaiting_payment';
  refunded := greatest(o.amount_refunded,p_refunded);
  next_status := case when refunded >= p_amount then 'refunded'
    when refunded > 0 or not committed then 'payment_review' else 'paid' end;
  update public.orders set razorpay_payment_id = p_payment_id, status = next_status,
    amount_refunded = refunded, inventory_committed = committed, paid_at = coalesce(paid_at,now()) where id = o.id;
  return next_status;
end;
$$;

revoke all on function public.expire_checkout_orders(integer) from public,anon,authenticated;
revoke all on function public.prepare_checkout(uuid,uuid,jsonb,text) from public,anon,authenticated;
revoke all on function public.record_checkout_payment(uuid,text,text,bigint,text,bigint,text) from public,anon,authenticated;
grant execute on function public.expire_checkout_orders(integer) to service_role;
grant execute on function public.prepare_checkout(uuid,uuid,jsonb,text) to service_role;
grant execute on function public.record_checkout_payment(uuid,text,text,bigint,text,bigint,text) to service_role;
