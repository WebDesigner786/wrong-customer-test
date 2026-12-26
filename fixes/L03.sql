alter policy "company updates stock" on public.parts_stock
  with check (company_id = private.my_company_id());
