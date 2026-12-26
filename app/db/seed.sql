-- Two invented shops. All names, numbers and addresses are made up.
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  ('a0000000-0000-0000-0000-000000000001', 'ann@anchor.example', '{"company_id":"aaaaaaaa-0000-0000-0000-000000000000"}', '{"company_id":"aaaaaaaa-0000-0000-0000-000000000000"}'),
  ('a0000000-0000-0000-0000-000000000002', 'max@anchor.example', '{"company_id":"aaaaaaaa-0000-0000-0000-000000000000"}', '{"company_id":"aaaaaaaa-0000-0000-0000-000000000000"}'),
  ('a0000000-0000-0000-0000-000000000003', 'tia@anchor.example', '{"company_id":"aaaaaaaa-0000-0000-0000-000000000000"}', '{"company_id":"aaaaaaaa-0000-0000-0000-000000000000"}'),
  ('a0000000-0000-0000-0000-000000000004', 'moe@anchor.example', '{"company_id":"aaaaaaaa-0000-0000-0000-000000000000"}', '{"company_id":"aaaaaaaa-0000-0000-0000-000000000000"}'),
  ('b0000000-0000-0000-0000-000000000001', 'bo@bluebird.example', '{"company_id":"bbbbbbbb-0000-0000-0000-000000000000"}', '{"company_id":"bbbbbbbb-0000-0000-0000-000000000000"}'),
  ('b0000000-0000-0000-0000-000000000002', 'mia@bluebird.example', '{"company_id":"bbbbbbbb-0000-0000-0000-000000000000"}', '{"company_id":"bbbbbbbb-0000-0000-0000-000000000000"}');

insert into public.companies (id, name) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Anchor Phone Repair'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'Bluebird Appliance Service');

insert into public.company_members (company_id, user_id, role, removed_at) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000001', 'owner', null),
  ('aaaaaaaa-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000002', 'manager', null),
  ('aaaaaaaa-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000003', 'technician', null),
  ('aaaaaaaa-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000004', 'technician', null),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000004', 'technician', now()),  -- moe left Bluebird
  ('bbbbbbbb-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000001', 'owner', null),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000002', 'manager', null);

insert into public.customers (id, company_id, name, phone) values
  (101, 'aaaaaaaa-0000-0000-0000-000000000000', 'Alex Rivera', '+1-555-0101'),
  (201, 'bbbbbbbb-0000-0000-0000-000000000000', 'Blair Chen', '+1-555-0201');
insert into public.jobs (id, company_id, customer_id, title) values
  (1001, 'aaaaaaaa-0000-0000-0000-000000000000', 101, 'Cracked screen'),
  (2001, 'bbbbbbbb-0000-0000-0000-000000000000', 201, 'Washer will not drain');
insert into public.invoices (id, company_id, job_id, total_cents, customer_email) values
  (5001, 'aaaaaaaa-0000-0000-0000-000000000000', 1001, 8900, 'alex@mail.example'),
  (5002, 'bbbbbbbb-0000-0000-0000-000000000000', 2001, 14500, 'blair@mail.example');
