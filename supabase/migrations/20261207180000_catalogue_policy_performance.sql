create index if not exists products_category_id_idx on public.products(category_id);

drop policy if exists "catalogue admins manage categories" on public.categories;
drop policy if exists "catalogue admins manage products" on public.products;
drop policy if exists "catalogue admins manage variants" on public.product_variants;
drop policy if exists "catalogue admins manage inventory" on public.inventory;

create policy "catalogue admins insert categories" on public.categories for insert
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));
create policy "catalogue admins update categories" on public.categories for update
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));
create policy "catalogue admins delete categories" on public.categories for delete
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));

create policy "catalogue admins insert products" on public.products for insert
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));
create policy "catalogue admins update products" on public.products for update
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));
create policy "catalogue admins delete products" on public.products for delete
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));

create policy "catalogue admins insert variants" on public.product_variants for insert
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));
create policy "catalogue admins update variants" on public.product_variants for update
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));
create policy "catalogue admins delete variants" on public.product_variants for delete
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));

create policy "catalogue admins insert inventory" on public.inventory for insert
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));
create policy "catalogue admins update inventory" on public.inventory for update
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'))
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));
create policy "catalogue admins delete inventory" on public.inventory for delete
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'));
