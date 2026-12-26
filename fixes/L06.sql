drop policy "company expense claims" on public.expense_claims;
create policy "company expense claims" on public.expense_claims for all to authenticated
  using (company_id = private.my_company_id()) with check (company_id = private.my_company_id());
