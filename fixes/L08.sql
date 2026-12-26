alter policy "take a job" on public.job_assignments
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.jobs j where j.id = job_id and j.company_id = private.my_company_id())
  );
