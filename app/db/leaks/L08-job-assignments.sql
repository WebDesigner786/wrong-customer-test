create table public.job_assignments (
  job_id bigint not null references public.jobs (id),
  user_id uuid not null references auth.users (id),
  primary key (job_id, user_id)
);
alter table public.job_assignments enable row level security;
create policy "see own assignments" on public.job_assignments
  for select to authenticated using (user_id = auth.uid());
create policy "take a job" on public.job_assignments
  for insert to authenticated with check (user_id = auth.uid());
-- Assigned technicians can open their job.
create policy "assigned technician reads job" on public.jobs
  for select to authenticated
  using (id in (select a.job_id from public.job_assignments a where a.user_id = auth.uid()));
