alter policy "members read supplier prices" on public.supplier_prices
  using (company_id in (
    select m.company_id from public.company_members m
    where m.user_id = auth.uid() and m.removed_at is null
  ));
