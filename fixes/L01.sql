alter table public.customer_notes enable row level security;
create policy "company notes" on public.customer_notes for all to authenticated
  using (company_id = private.my_company_id()) with check (company_id = private.my_company_id());
