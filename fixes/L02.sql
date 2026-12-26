drop policy "signed in users read quotes" on public.price_quotes;
create policy "company reads quotes" on public.price_quotes
  for select to authenticated using (company_id = private.my_company_id());
