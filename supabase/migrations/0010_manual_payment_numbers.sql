alter table public.payments drop constraint payments_method_check;
alter table public.payments add constraint payments_method_check check (method in ('bkash','nagad','rocket','upay','bank','other','sslcommerz'));
-- Receiving numbers shown to students; admins edit them at /admin/settings
insert into public.website_settings (key, value) values
 ('pay_number_bkash','01762324527'),('pay_number_nagad','01762324527'),
 ('pay_number_rocket','01762324527'),('pay_number_upay','01762324527'),
 ('pay_instructions','Use Send Money to the number shown for your chosen method, then enter your sender number and the transaction ID below.')
on conflict (key) do nothing;
