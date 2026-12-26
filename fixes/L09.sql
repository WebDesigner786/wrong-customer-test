drop policy "signed in users manage job files" on storage.objects;
create policy "company manages own job files" on storage.objects for all to authenticated
  using (bucket_id = 'job-files' and (storage.foldername(name))[1] = private.my_company_id()::text)
  with check (bucket_id = 'job-files' and (storage.foldername(name))[1] = private.my_company_id()::text);
