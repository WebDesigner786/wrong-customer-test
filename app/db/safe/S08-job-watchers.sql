-- No company check in the policy. Users can only read their own rows; only the server writes.
create table public.job_watchers (
  job_id bigint not null references public.jobs (id),
  user_id uuid not null references auth.users (id),
  primary key (job_id, user_id)
);
alter table public.job_watchers enable row level security;
create policy "see own watch list" on public.job_watchers
  for select to authenticated using (user_id = auth.uid());
insert into public.job_watchers (job_id, user_id) values
  (1001, 'a0000000-0000-0000-0000-000000000001'),
  (2001, 'b0000000-0000-0000-0000-000000000001');
