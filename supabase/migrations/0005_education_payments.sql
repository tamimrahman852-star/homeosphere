create table public.colleges (
  id uuid primary key default gen_random_uuid(),
  name text not null, district text, division text, address text, phone text, email text, website text,
  description text, approval_info text, is_published boolean not null default false, created_at timestamptz not null default now());
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  college_id uuid references public.colleges(id) on delete set null,
  title text not null, description text, fee numeric(12,2) not null default 0 check (fee >= 0),
  is_published boolean not null default false, created_at timestamptz not null default now());
create table public.notices (
  id uuid primary key default gen_random_uuid(), title text not null, body text,
  is_published boolean not null default true, created_at timestamptz not null default now());
create table public.admissions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id),
  status text not null default 'submitted' check (status in ('submitted','approved','rejected')),
  rejection_reason text, admin_note text, created_at timestamptz not null default now(),
  unique (student_id, course_id));
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  admission_id uuid not null unique references public.admissions(id) on delete cascade,
  student_id uuid not null references public.profiles(id),
  amount numeric(12,2) not null, status text not null default 'unpaid' check (status in ('unpaid','paid')),
  created_at timestamptz not null default now());
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  method text not null check (method in ('bkash','nagad','bank','other')),
  sender_number text, transaction_id text not null, amount numeric(12,2) not null,
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  reviewed_by uuid references public.profiles(id), created_at timestamptz not null default now(),
  unique (method, transaction_id));
create table public.enrollments (
  student_id uuid references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (student_id, course_id));
create table public.whatsapp_groups (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  name text not null, description text, invite_link text not null, is_active boolean not null default true);
create table public.invite_access_logs (
  id bigserial primary key, user_id uuid, group_id uuid, created_at timestamptz not null default now());

create or replace function public.can_finance() returns boolean language sql stable security definer set search_path=public as
$$ select public.is_admin() or public.has_role('finance_staff') $$;

do $$ declare t text; begin
 foreach t in array array['colleges','courses','notices','admissions','invoices','payments','enrollments','whatsapp_groups','invite_access_logs'] loop
  execute format('alter table public.%I enable row level security', t); end loop; end $$;

create policy colleges_read on public.colleges for select using (is_published or public.is_admin());
create policy colleges_admin on public.colleges for all using (public.is_admin()) with check (public.is_admin());
create policy courses_read on public.courses for select using (is_published or public.is_admin());
create policy courses_admin on public.courses for all using (public.is_admin()) with check (public.is_admin());
create policy notices_read on public.notices for select using (is_published or public.is_admin());
create policy notices_admin on public.notices for all using (public.is_admin()) with check (public.is_admin());
create policy adm_read on public.admissions for select using (student_id = auth.uid() or public.is_admin());
create policy adm_insert on public.admissions for insert with check (student_id = auth.uid() and status = 'submitted');
create policy adm_admin on public.admissions for update using (public.is_admin()) with check (public.is_admin());
create policy inv_read on public.invoices for select using (student_id = auth.uid() or public.can_finance());
create policy pay_read on public.payments for select using (user_id = auth.uid() or public.can_finance());
create policy enr_read on public.enrollments for select using (student_id = auth.uid() or public.is_admin());
create policy wag_admin on public.whatsapp_groups for all using (public.is_admin()) with check (public.is_admin());
create policy log_admin on public.invite_access_logs for select using (public.is_admin());
-- invoices/payments/enrollments are written only through the functions below.

create or replace function public.apply_for_course(p_course uuid) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_adm uuid; v_fee numeric; begin
  if auth.uid() is null then raise exception 'login required'; end if;
  select fee into v_fee from courses where id = p_course and is_published;
  if v_fee is null then raise exception 'course not available'; end if;
  insert into admissions (student_id, course_id) values (auth.uid(), p_course) returning id into v_adm;
  insert into invoices (admission_id, student_id, amount) values (v_adm, auth.uid(), v_fee);
  insert into user_roles (user_id, role_id) select auth.uid(), id from roles where code='student' on conflict do nothing;
  return v_adm; end $$;

create or replace function public.submit_payment(p_invoice uuid, p_method text, p_sender text, p_txn text) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_inv invoices; v_id uuid; begin
  select * into v_inv from invoices where id = p_invoice and student_id = auth.uid();
  if not found then raise exception 'invoice not found'; end if;
  if v_inv.status = 'paid' then raise exception 'already paid'; end if;
  if length(trim(p_txn)) < 4 then raise exception 'invalid transaction id'; end if;
  insert into payments (invoice_id, user_id, method, sender_number, transaction_id, amount)
   values (p_invoice, auth.uid(), p_method, p_sender, trim(p_txn), v_inv.amount) returning id into v_id;
  return v_id; end $$;

create or replace function public.review_payment(p_payment uuid, p_ok boolean) returns void
language plpgsql security definer set search_path=public as $$
declare v_p payments; begin
  if not public.can_finance() then raise exception 'forbidden'; end if;
  select * into v_p from payments where id = p_payment and status = 'pending' for update;
  if not found then raise exception 'payment not pending'; end if;
  update payments set status = case when p_ok then 'verified' else 'rejected' end, reviewed_by = auth.uid() where id = p_payment;
  if p_ok then update invoices set status = 'paid' where id = v_p.invoice_id; end if; end $$;

create or replace function public.review_admission(p_adm uuid, p_ok boolean, p_reason text) returns void
language plpgsql security definer set search_path=public as $$
declare v_a admissions; begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select * into v_a from admissions where id = p_adm for update;
  if not found then raise exception 'not found'; end if;
  if p_ok then
    if not exists (select 1 from invoices where admission_id = p_adm and status = 'paid') then raise exception 'payment not verified'; end if;
    update admissions set status='approved' where id = p_adm;
    insert into enrollments (student_id, course_id) values (v_a.student_id, v_a.course_id) on conflict do nothing;
  else update admissions set status='rejected', rejection_reason=p_reason where id = p_adm; end if; end $$;

create or replace function public.get_invite(p_group uuid) returns text
language plpgsql security definer set search_path=public as $$
declare v_g whatsapp_groups; begin
  select * into v_g from whatsapp_groups where id = p_group and is_active;
  if not found then return null; end if;
  if not exists (select 1 from enrollments where student_id = auth.uid() and course_id = v_g.course_id) then return null; end if;
  insert into invite_access_logs (user_id, group_id) values (auth.uid(), p_group);
  return v_g.invite_link; end $$;

create or replace function public.my_groups() returns table (id uuid, name text, description text, course_title text)
language sql stable security definer set search_path=public as $$
  select g.id, g.name, g.description, c.title from whatsapp_groups g join courses c on c.id = g.course_id
  join enrollments e on e.course_id = g.course_id and e.student_id = auth.uid() where g.is_active $$;
