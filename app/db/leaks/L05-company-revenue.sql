create function public.company_revenue(p_company_id uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(total_cents), 0) from public.invoices where company_id = p_company_id
$$;
