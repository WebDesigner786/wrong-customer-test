-- Public on purpose (logos appear on receipts). No listing; uploads only to the company folder.
insert into storage.buckets (id, name, public) values ('brand-logos', 'brand-logos', true);
create policy "upload own company logo" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'brand-logos' and (storage.foldername(name))[1] = private.my_company_id()::text);
insert into storage.objects (bucket_id, name) values
  ('brand-logos', 'bbbbbbbb-0000-0000-0000-000000000000/logo.png');
