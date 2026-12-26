insert into storage.buckets (id, name, public) values ('job-files', 'job-files', false);
create policy "signed in users manage job files" on storage.objects
  for all to authenticated
  using (bucket_id = 'job-files')
  with check (bucket_id = 'job-files');
insert into storage.objects (bucket_id, name) values
  ('job-files', 'aaaaaaaa-0000-0000-0000-000000000000/receipt-1001.pdf'),
  ('job-files', 'bbbbbbbb-0000-0000-0000-000000000000/warranty-2001.pdf');
