create table public.patient_cases (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'draft' check (status in ('draft','submitted','reviewed')),
  questionnaire_snapshot jsonb,
  created_at timestamptz not null default now(),
  submitted_at timestamptz
);
create table public.case_answers (
  case_id uuid not null references public.patient_cases(id) on delete cascade,
  question_id uuid not null references public.questions(id),
  value jsonb,
  primary key (case_id, question_id)
);
create index on public.patient_cases (patient_id, status);
alter table public.patient_cases enable row level security;
alter table public.case_answers enable row level security;

create policy cases_own_select on public.patient_cases for select using (patient_id = auth.uid() or public.is_admin());
create policy cases_own_insert on public.patient_cases for insert with check (patient_id = auth.uid());
create policy cases_own_update on public.patient_cases for update using (patient_id = auth.uid() and status = 'draft') with check (patient_id = auth.uid());

create policy answers_select on public.case_answers for select using (
  exists (select 1 from patient_cases c where c.id = case_id and (c.patient_id = auth.uid() or public.is_admin())));
create policy answers_write on public.case_answers for all using (
  exists (select 1 from patient_cases c where c.id = case_id and c.patient_id = auth.uid() and c.status = 'draft'))
  with check (exists (select 1 from patient_cases c where c.id = case_id and c.patient_id = auth.uid() and c.status = 'draft'));
