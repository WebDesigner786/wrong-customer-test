create view public.job_summary with (security_invoker = true) as
  select j.id, j.company_id, j.title, c.name as customer_name
  from public.jobs j join public.customers c on c.id = j.customer_id;
