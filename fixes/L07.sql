alter policy "add photos to own jobs" on public.job_photos
  with check (
    company_id = private.my_company_id()
    and exists (select 1 from public.jobs j where j.id = job_id and j.company_id = private.my_company_id())
  );
