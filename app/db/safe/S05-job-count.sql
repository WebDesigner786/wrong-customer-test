-- Takes a company id from the caller, but refuses any company except the caller's own.
create function public.company_job_count(p_company_id uuid) returns bigint
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_company_id is distinct from private.my_company_id() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return (select count(*) from public.jobs where company_id = p_company_id);
end
$$;
