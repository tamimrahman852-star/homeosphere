create table public.practitioner_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  qualification text not null, registration_no text, bio text,
  verification_status text not null default 'pending' check (verification_status in ('pending','verified','rejected')),
  verified_by uuid references public.profiles(id), created_at timestamptz not null default now());
create table public.practitioner_reviews (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.patient_cases(id) on delete cascade,
  practitioner_id uuid not null references public.profiles(id),
  note text not null, created_at timestamptz not null default now());
create table public.case_assignments (
  case_id uuid not null references public.patient_cases(id) on delete cascade,
  practitioner_id uuid not null references public.profiles(id),
  primary key (case_id, practitioner_id));
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  practitioner_id uuid references public.profiles(id),
  requested_at timestamptz not null, reason text,
  status text not null default 'requested' check (status in ('requested','confirmed','cancelled','completed')),
  created_at timestamptz not null default now());
alter table public.practitioner_profiles enable row level security;
alter table public.practitioner_reviews enable row level security;
alter table public.case_assignments enable row level security;
alter table public.appointments enable row level security;

-- only verified practitioners are publicly listed
create policy pp_read on public.practitioner_profiles for select using (verification_status = 'verified' or user_id = auth.uid() or public.is_admin());
create policy pp_insert on public.practitioner_profiles for insert with check (user_id = auth.uid() and verification_status = 'pending');
create policy pp_update_own on public.practitioner_profiles for update using (user_id = auth.uid()) with check (user_id = auth.uid() and verification_status = 'pending');
create policy pp_admin on public.practitioner_profiles for all using (public.is_admin()) with check (public.is_admin());

create or replace function public.is_verified_practitioner() returns boolean language sql stable security definer set search_path=public as
$$ select exists (select 1 from practitioner_profiles where user_id = auth.uid() and verification_status='verified') and public.has_role('practitioner') $$;

create policy ca_read on public.case_assignments for select using (practitioner_id = auth.uid() or public.is_admin());
create policy ca_admin on public.case_assignments for all using (public.is_admin()) with check (public.is_admin());
-- assigned verified practitioners may read submitted cases and answers
create policy cases_practitioner on public.patient_cases for select using (
  public.is_verified_practitioner() and status <> 'draft' and exists (select 1 from case_assignments a where a.case_id = id and a.practitioner_id = auth.uid()));
create policy answers_practitioner on public.case_answers for select using (
  public.is_verified_practitioner() and exists (select 1 from case_assignments a where a.case_id = case_answers.case_id and a.practitioner_id = auth.uid()));
create policy pr_read on public.practitioner_reviews for select using (
  practitioner_id = auth.uid() or public.is_admin() or exists (select 1 from patient_cases c where c.id = case_id and c.patient_id = auth.uid()));
create policy pr_insert on public.practitioner_reviews for insert with check (
  practitioner_id = auth.uid() and public.is_verified_practitioner() and exists (select 1 from case_assignments a where a.case_id = practitioner_reviews.case_id and a.practitioner_id = auth.uid()));
create policy ap_read on public.appointments for select using (patient_id = auth.uid() or practitioner_id = auth.uid() or public.is_admin());
create policy ap_insert on public.appointments for insert with check (patient_id = auth.uid() and status = 'requested');
create policy ap_update on public.appointments for update using (practitioner_id = auth.uid() or public.is_admin() or patient_id = auth.uid());

create or replace function public.verify_practitioner(p_user uuid, p_ok boolean) returns void
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update practitioner_profiles set verification_status = case when p_ok then 'verified' else 'rejected' end, verified_by = auth.uid() where user_id = p_user;
  if p_ok then insert into user_roles (user_id, role_id) select p_user, id from roles where code='practitioner' on conflict do nothing;
  else delete from user_roles where user_id = p_user and role_id = (select id from roles where code='practitioner'); end if;
end $$;
