create table public.patient_profiles (user_id uuid primary key references public.profiles(id) on delete cascade,
  dob date, gender text check (gender in ('male','female','other')), blood_group text, address text, occupation text, marital_status text, updated_at timestamptz not null default now());
create table public.medical_histories (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('past','family','personal')), description text not null, created_at timestamptz not null default now());
create table public.medications (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, name text not null, dose text, created_at timestamptz not null default now());
create table public.allergies (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, substance text not null, reaction text, created_at timestamptz not null default now());
create table public.followups (id uuid primary key default gen_random_uuid(), case_id uuid not null references public.patient_cases(id) on delete cascade,
  practitioner_id uuid not null references public.profiles(id), note text not null, due_at timestamptz, created_at timestamptz not null default now());
create table public.refunds (id uuid primary key default gen_random_uuid(), payment_id uuid not null references public.payments(id), amount numeric(12,2) not null check (amount > 0),
  reason text, status text not null default 'requested' check (status in ('requested','approved','rejected','processed')), requested_by uuid references public.profiles(id), created_at timestamptz not null default now());
create table public.data_requests (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('export','deletion')), status text not null default 'open' check (status in ('open','done')), created_at timestamptz not null default now());
create table public.website_settings (key text primary key, value text not null);

do $$ declare t text; begin foreach t in array array['patient_profiles','medical_histories','medications','allergies','followups','refunds','data_requests','website_settings'] loop
 execute format('alter table public.%I enable row level security', t); end loop;
 foreach t in array array['patient_profiles','medical_histories','medications','allergies'] loop
 execute format('create policy %I_own on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t, t);
 end loop; end $$;
create policy ph_assigned_read on public.patient_profiles for select using (public.is_verified_practitioner() and exists (select 1 from patient_cases c join case_assignments a on a.case_id = c.id where c.patient_id = user_id and a.practitioner_id = auth.uid()));
create policy fu_read on public.followups for select using (practitioner_id = auth.uid() or public.is_admin() or exists (select 1 from patient_cases c where c.id = case_id and c.patient_id = auth.uid()));
create policy fu_insert on public.followups for insert with check (practitioner_id = auth.uid() and public.is_verified_practitioner() and exists (select 1 from case_assignments a where a.case_id = followups.case_id and a.practitioner_id = auth.uid()));
create policy rf_read on public.refunds for select using (public.can_finance() or exists (select 1 from payments p where p.id = payment_id and p.user_id = auth.uid()));
create policy rf_finance on public.refunds for all using (public.can_finance()) with check (public.can_finance());
create policy dr_own on public.data_requests for select using (user_id = auth.uid() or public.is_admin());
create policy dr_insert on public.data_requests for insert with check (user_id = auth.uid());
create policy dr_admin on public.data_requests for update using (public.is_admin());
create policy ws_read on public.website_settings for select using (true);
create policy ws_admin on public.website_settings for all using (public.is_admin()) with check (public.is_admin());

-- gateway payments: add method, and a confirm function callable only with the service role
alter table public.payments drop constraint payments_method_check;
alter table public.payments add constraint payments_method_check check (method in ('bkash','nagad','bank','other','sslcommerz'));
alter table public.payments alter column user_id drop not null;
create or replace function public.gateway_confirm(p_txn text, p_amount numeric) returns boolean
language plpgsql security definer set search_path=public as $$
declare v_p payments; begin
  select * into v_p from payments where method='sslcommerz' and transaction_id = p_txn for update;
  if not found or v_p.status <> 'pending' then return false; end if;
  if v_p.amount <> p_amount then return false; end if;
  update payments set status='verified' where id = v_p.id;
  update invoices set status='paid' where id = v_p.invoice_id;
  return true; end $$;
revoke execute on function public.gateway_confirm(text, numeric) from public, anon, authenticated;
grant execute on function public.gateway_confirm(text, numeric) to service_role;

create or replace function public.request_refund(p_payment uuid, p_amount numeric, p_reason text) returns void
language plpgsql security definer set search_path=public as $$
declare v_p payments; begin
  if not public.can_finance() then raise exception 'forbidden'; end if;
  select * into v_p from payments where id = p_payment and status = 'verified';
  if not found then raise exception 'only verified payments can be refunded'; end if;
  if p_amount > v_p.amount - coalesce((select sum(amount) from refunds where payment_id = p_payment and status <> 'rejected'),0) then raise exception 'exceeds refundable amount'; end if;
  insert into refunds (payment_id, amount, reason, requested_by) values (p_payment, p_amount, p_reason, auth.uid()); end $$;
insert into public.website_settings (key, value) values ('contact_phone',''),('contact_email',''),('hero_title','Homeopathy care and education'),('hero_subtitle','Structured case taking and DHMS learning') on conflict do nothing;
