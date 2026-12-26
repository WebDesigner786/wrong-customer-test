alter table public.loyalty_members drop constraint loyalty_members_phone_key;
alter table public.loyalty_members add unique (company_id, phone);
