-- With security invoker, the caller's own row rules apply to the sum.
alter function public.company_revenue(uuid) security invoker;
