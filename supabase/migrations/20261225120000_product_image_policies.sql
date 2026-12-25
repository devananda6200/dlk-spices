-- Create a PUBLIC "product-images" bucket through the Storage dashboard first.
-- Configure 4 MB max size; allowed MIME types: image/png, image/jpeg, image/webp.
-- Public download URLs do not need a SELECT policy. Writes require catalogue membership.
create policy "catalogue admins upload product images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'product-images' and
    name ~ '^products/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(png|jpg|webp)$' and
    (select public.is_catalogue_admin())
  );

create policy "catalogue admins read product image metadata"
  on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and (select public.is_catalogue_admin()));

-- No update/delete policy: existing photos cannot be overwritten or removed by application roles.
