-- 0016: real-time doctor<->patient chat support, role dashboard stats, ACS-style course management.
-- Additive only.

-- ============ A. Chat ============
create table public.case_chat_reads (
  case_id uuid not null references public.patient_cases(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (case_id, user_id));
alter table public.case_chat_reads enable row level security;
create policy ccr_own on public.case_chat_reads for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.mark_case_read(p_case uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null or not public.case_can_read(p_case) then return; end if;
  insert into case_chat_reads (case_id, user_id, last_read_at) values (p_case, auth.uid(), now())
  on conflict (case_id, user_id) do update set last_read_at = now();
end $$;
revoke execute on function public.mark_case_read(uuid) from public, anon;

-- unread incoming messages per conversation for the current user (patient side and doctor side)
create or replace function public.chat_unread() returns table (case_id uuid, unread bigint)
language sql stable security definer set search_path=public as $$
  select m.case_id, count(*) from case_messages m
  join patient_cases c on c.id = m.case_id
  left join case_chat_reads r on r.case_id = m.case_id and r.user_id = auth.uid()
  where m.author_id <> auth.uid()
    and m.created_at > coalesce(r.last_read_at, 'epoch'::timestamptz)
    and (c.patient_id = auth.uid()
         or (c.status <> 'draft' and exists (select 1 from case_assignments a where a.case_id = c.id and a.practitioner_id = auth.uid())))
  group by m.case_id $$;
revoke execute on function public.chat_unread() from public, anon;

-- conversations the user takes part in, with last message (inbox)
create or replace function public.chat_inbox() returns table (case_id uuid, other_name text, role text, last_body text, last_at timestamptz, unread bigint, doctor_status text)
language sql stable security definer set search_path=public as $$
  select c.id,
         case when c.patient_id = auth.uid() then (select p.full_name from profiles p where p.id = c.doctor_id)
              else (select p.full_name from profiles p where p.id = c.patient_id) end,
         case when c.patient_id = auth.uid() then 'patient' else 'doctor' end,
         lm.body, lm.created_at,
         coalesce((select u.unread from public.chat_unread() u where u.case_id = c.id), 0),
         c.doctor_status
  from patient_cases c
  left join lateral (select body, created_at from case_messages m where m.case_id = c.id order by created_at desc limit 1) lm on true
  where c.engine and c.status <> 'draft' and c.doctor_id is not null
    and (c.patient_id = auth.uid() or exists (select 1 from case_assignments a where a.case_id = c.id and a.practitioner_id = auth.uid()))
  order by coalesce(lm.created_at, c.sent_at) desc nulls last $$;
revoke execute on function public.chat_inbox() from public, anon;

-- one bell notification per burst of chat messages (no spam)
create or replace function public.trg_case_message() returns trigger language plpgsql security definer set search_path=public as $$
declare c patient_cases; v_to uuid; v_title text;
begin
  select * into c from patient_cases where id = new.case_id;
  if new.author_role = 'doctor' then
    update patient_cases set doctor_status = 'replied', reviewed_at = now() where id = new.case_id;
    v_to := c.patient_id; v_title := 'New message from your doctor';
  elsif c.doctor_id is not null then
    v_to := c.doctor_id; v_title := 'New message from patient';
  end if;
  if v_to is not null and not exists (select 1 from notifications where user_id = v_to and title = v_title and not is_read and created_at > now() - interval '15 minutes') then
    perform public.notify(v_to, v_title, 'Open the case chat to read and reply.');
  end if;
  insert into audit_logs (actor, action, table_name, record_id) values (new.author_id, 'CASE_MESSAGE_' || upper(new.author_role), 'case_messages', new.id::text);
  return new; end $$;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'case_messages') then
    alter publication supabase_realtime add table public.case_messages;
  end if;
end $$;

-- ============ B. Course platform (ACS-style) ============
alter table public.courses
  add column if not exists subtitle text,
  add column if not exists category text,
  add column if not exists level text check (level in ('beginner','intermediate','advanced','all')),
  add column if not exists duration_text text,
  add column if not exists start_date date,
  add column if not exists end_date date,
  add column if not exists schedule_text text,
  add column if not exists seats int check (seats is null or seats > 0),
  add column if not exists mode text not null default 'online' check (mode in ('online','offline','hybrid')),
  add column if not exists requirements text,
  add column if not exists outcomes text,
  add column if not exists application_deadline date,
  add column if not exists admissions_open boolean not null default true,
  add column if not exists auto_approve boolean not null default false;

create table public.course_form_fields (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  sort_order int not null default 0,
  field_key text not null check (field_key ~ '^[a-z0-9_]{2,40}$'),
  label_bn text not null, label_en text,
  type text not null default 'text' check (type in ('text','textarea','number','date','select','phone')),
  required boolean not null default false,
  options jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  unique (course_id, field_key));
alter table public.course_form_fields enable row level security;
create policy cff_read on public.course_form_fields for select using (public.is_admin() or exists (select 1 from courses c where c.id = course_id and c.is_published));
create policy cff_admin on public.course_form_fields for all using (public.is_admin()) with check (public.is_admin());

create table public.student_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  name_en text, name_bn text, father_name text, mother_name text, dob date,
  gender text check (gender in ('male','female','other')),
  whatsapp text, guardian_phone text, address text, current_institute text,
  education jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now());
alter table public.student_profiles enable row level security;
create policy sp_own on public.student_profiles for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy sp_admin on public.student_profiles for select using (public.is_admin());

alter table public.admissions
  add column if not exists form_data jsonb not null default '{}'::jsonb,
  add column if not exists education_snapshot jsonb,
  add column if not exists profile_snapshot jsonb;

create or replace function public.course_instructors(p_course uuid) returns table (teacher_id uuid, full_name text)
language sql stable security definer set search_path=public as $$
  select ct.teacher_id, p.full_name from course_teachers ct join profiles p on p.id = ct.teacher_id
  where ct.course_id = p_course and (public.is_admin() or exists (select 1 from courses c where c.id = p_course and c.is_published)) $$;

create or replace function public.course_seats_left(p_course uuid) returns int language sql stable security definer set search_path=public as $$
  select case when c.seats is null then null else greatest(c.seats - (select count(*) from admissions a where a.course_id = c.id and a.status in ('submitted','approved')), 0)::int end
  from courses c where c.id = p_course and (c.is_published or public.is_admin()) $$;

create or replace function public.auto_enroll(p_adm uuid) returns void language plpgsql security definer set search_path=public as $$
declare a admissions; c courses;
begin
  select * into a from admissions where id = p_adm for update;
  if not found or a.status <> 'submitted' then return; end if;
  select * into c from courses where id = a.course_id;
  if not c.auto_approve then return; end if;
  if not exists (select 1 from invoices where admission_id = p_adm and status = 'paid') then return; end if;
  update admissions set status = 'approved' where id = p_adm;
  insert into enrollments (student_id, course_id) values (a.student_id, a.course_id) on conflict do nothing;
end $$;
revoke execute on function public.auto_enroll(uuid) from public, anon, authenticated;

create or replace function public.trg_invoice_autoenroll() returns trigger language plpgsql security definer set search_path=public as $$
begin if new.status = 'paid' and old.status is distinct from 'paid' then perform public.auto_enroll(new.admission_id); end if; return new; end $$;
create trigger invoice_autoenroll after update of status on public.invoices for each row execute function public.trg_invoice_autoenroll();

create or replace function public.apply_course(p_course uuid, p_profile jsonb, p_answers jsonb default '{}'::jsonb) returns uuid
language plpgsql security definer set search_path=public as $$
declare c courses; f record; v_adm uuid; v_edu jsonb; v_clean jsonb := '{}'::jsonb; v_val text; e jsonb; v_wa text;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  select * into c from courses where id = p_course and is_published;
  if not found then raise exception 'course not available'; end if;
  if not c.admissions_open then raise exception 'admissions are closed for this course'; end if;
  if c.application_deadline is not null and c.application_deadline < current_date then raise exception 'application deadline has passed'; end if;
  if c.seats is not null and (select count(*) from admissions where course_id = p_course and status in ('submitted','approved')) >= c.seats then raise exception 'no seats left'; end if;

  v_wa := regexp_replace(coalesce(p_profile->>'whatsapp',''), '[\s-]', '', 'g');
  if length(trim(coalesce(p_profile->>'name_en',''))) < 2 then raise exception 'please fill all required fields: name'; end if;
  if v_wa !~ '^\+?\d{10,15}$' then raise exception 'please enter a valid WhatsApp number'; end if;
  if coalesce(p_profile->>'dob','') = '' then raise exception 'please fill all required fields: date of birth'; end if;
  if coalesce(p_profile->>'gender','') not in ('male','female','other') then raise exception 'please fill all required fields: gender'; end if;
  if length(trim(coalesce(p_profile->>'address',''))) < 4 then raise exception 'please fill all required fields: address'; end if;
  v_edu := coalesce(p_profile->'education', '[]'::jsonb);
  if jsonb_typeof(v_edu) <> 'array' or jsonb_array_length(v_edu) = 0 or jsonb_array_length(v_edu) > 10 then raise exception 'please add at least one education record'; end if;
  for e in select * from jsonb_array_elements(v_edu) loop
    if length(trim(coalesce(e->>'level',''))) < 2 or length(trim(coalesce(e->>'institute',''))) < 2 or coalesce(e->>'year','') !~ '^\d{4}$' then raise exception 'each education record needs level, institute and passing year'; end if;
  end loop;

  for f in select * from course_form_fields where course_id = p_course and is_active order by sort_order loop
    v_val := nullif(trim(coalesce(p_answers->>f.field_key, '')), '');
    if f.required and v_val is null then raise exception 'please answer: %', coalesce(f.label_en, f.label_bn); end if;
    if v_val is not null then
      if f.type = 'select' and not (f.options ? v_val) then raise exception 'invalid choice for: %', coalesce(f.label_en, f.label_bn); end if;
      v_clean := v_clean || jsonb_build_object(f.field_key, left(v_val, 2000));
    end if;
  end loop;

  insert into student_profiles (user_id, name_en, name_bn, father_name, mother_name, dob, gender, whatsapp, guardian_phone, address, current_institute, education, updated_at)
  values (auth.uid(), trim(p_profile->>'name_en'), nullif(trim(coalesce(p_profile->>'name_bn','')),''), nullif(trim(coalesce(p_profile->>'father_name','')),''), nullif(trim(coalesce(p_profile->>'mother_name','')),''),
          (p_profile->>'dob')::date, p_profile->>'gender', v_wa, nullif(trim(coalesce(p_profile->>'guardian_phone','')),''), trim(p_profile->>'address'), nullif(trim(coalesce(p_profile->>'current_institute','')),''), v_edu, now())
  on conflict (user_id) do update set name_en = excluded.name_en, name_bn = excluded.name_bn, father_name = excluded.father_name, mother_name = excluded.mother_name, dob = excluded.dob,
    gender = excluded.gender, whatsapp = excluded.whatsapp, guardian_phone = excluded.guardian_phone, address = excluded.address, current_institute = excluded.current_institute, education = excluded.education, updated_at = now();

  insert into admissions (student_id, course_id, name_en, college_name, whatsapp, form_data, education_snapshot, profile_snapshot, note)
  values (auth.uid(), p_course, trim(p_profile->>'name_en'), nullif(trim(coalesce(p_profile->>'current_institute','')),''), v_wa, v_clean, v_edu,
          jsonb_build_object('father_name', p_profile->>'father_name', 'mother_name', p_profile->>'mother_name', 'dob', p_profile->>'dob', 'gender', p_profile->>'gender', 'address', p_profile->>'address', 'guardian_phone', p_profile->>'guardian_phone', 'name_bn', p_profile->>'name_bn'),
          nullif(left(trim(coalesce(p_answers->>'_note','')), 1000), ''))
  returning id into v_adm;
  insert into invoices (admission_id, student_id, amount, status) values (v_adm, auth.uid(), c.fee, case when c.fee = 0 then 'paid' else 'unpaid' end);
  insert into user_roles (user_id, role_id) select auth.uid(), id from roles where code = 'student' on conflict do nothing;
  perform public.notify_admins('New course application', 'A student applied for "' || c.title || '" and is waiting for review.');
  if c.fee = 0 then perform public.auto_enroll(v_adm); end if;
  return v_adm;
end $$;
revoke execute on function public.apply_course(uuid, jsonb, jsonb) from public, anon;

-- ============ C. Role dashboard stats (one round-trip, role-checked) ============
create or replace function public.dashboard_stats() returns jsonb language plpgsql stable security definer set search_path=public as $$
declare u uuid := auth.uid(); r jsonb; v_doc boolean; v_teacher boolean;
begin
  if u is null then return '{}'::jsonb; end if;
  r := jsonb_build_object('roles', (select coalesce(jsonb_agg(ro.code), '[]'::jsonb) from user_roles ur join roles ro on ro.id = ur.role_id where ur.user_id = u));
  r := r || jsonb_build_object('patient', jsonb_build_object(
    'drafts', (select count(*) from patient_cases where patient_id = u and status = 'draft'),
    'not_sent', (select count(*) from patient_cases where patient_id = u and status <> 'draft' and engine and doctor_status = 'none'),
    'with_doctor', (select count(*) from patient_cases where patient_id = u and doctor_status in ('sent','viewed')),
    'replied', (select count(*) from patient_cases where patient_id = u and doctor_status = 'replied'),
    'unread', (select coalesce(sum(x.unread), 0) from public.chat_unread() x where exists (select 1 from patient_cases c where c.id = x.case_id and c.patient_id = u)),
    'appointments', (select count(*) from appointments where patient_id = u and status in ('requested','confirmed') and requested_at >= now())));
  r := r || jsonb_build_object('student', jsonb_build_object(
    'enrolled', (select count(*) from enrollments where student_id = u),
    'applications', (select count(*) from admissions where student_id = u and status = 'submitted'),
    'unpaid', (select count(*) from invoices i join admissions a on a.id = i.admission_id where i.student_id = u and i.status = 'unpaid' and a.status = 'submitted'
               and not exists (select 1 from payments p where p.invoice_id = i.id and p.status = 'pending')),
    'payment_pending', (select count(*) from payments where user_id = u and status = 'pending'),
    'assignments', (select count(*) from assignments a where exists (select 1 from enrollments e where e.course_id = a.course_id and e.student_id = u)
                    and (a.due_at is null or a.due_at > now()) and not exists (select 1 from submissions s where s.assignment_id = a.id and s.student_id = u)),
    'exams', (select count(*) from exams x where x.is_published and exists (select 1 from enrollments e where e.course_id = x.course_id and e.student_id = u)
              and not exists (select 1 from exam_attempts t where t.exam_id = x.id and t.student_id = u)),
    'certificates', (select count(*) from certificates where student_id = u)));
  select exists (select 1 from practitioner_profiles where user_id = u) into v_doc;
  if v_doc then
    r := r || jsonb_build_object('doctor', jsonb_build_object(
      'status', (select verification_status from practitioner_profiles where user_id = u),
      'new_cases', (select count(*) from patient_cases c where c.status <> 'draft' and c.doctor_status = 'sent' and exists (select 1 from case_assignments a where a.case_id = c.id and a.practitioner_id = u)),
      'urgent', (select count(*) from patient_cases c where c.status <> 'draft' and c.doctor_status in ('sent','viewed') and jsonb_typeof(c.alerts) = 'array' and jsonb_array_length(c.alerts) > 0
                 and exists (select 1 from case_assignments a where a.case_id = c.id and a.practitioner_id = u)),
      'unread', (select coalesce(sum(x.unread), 0) from public.chat_unread() x where exists (select 1 from patient_cases c where c.id = x.case_id and c.patient_id <> u)),
      'appt_requests', (select count(*) from appointments where practitioner_id = u and status = 'requested'),
      'upcoming', (select count(*) from appointments where practitioner_id = u and status = 'confirmed' and requested_at >= now()),
      'followups', (select count(*) from followups where practitioner_id = u and due_at is not null and due_at < now() + interval '7 days'),
      'total_cases', (select count(*) from case_assignments a join patient_cases c on c.id = a.case_id where a.practitioner_id = u and c.status <> 'draft')));
  end if;
  select exists (select 1 from teacher_applications where user_id = u) or exists (select 1 from course_teachers where teacher_id = u) into v_teacher;
  if v_teacher then
    r := r || jsonb_build_object('teacher', jsonb_build_object(
      'status', (select status from teacher_applications where user_id = u),
      'courses', (select count(*) from course_teachers where teacher_id = u),
      'students', (select count(distinct e.student_id) from enrollments e join course_teachers ct on ct.course_id = e.course_id where ct.teacher_id = u),
      'to_grade', (select count(*) from submissions s join assignments a on a.id = s.assignment_id join course_teachers ct on ct.course_id = a.course_id where ct.teacher_id = u and s.grade is null),
      'assignments', (select count(*) from assignments a join course_teachers ct on ct.course_id = a.course_id where ct.teacher_id = u),
      'exams', (select count(*) from exams x join course_teachers ct on ct.course_id = x.course_id where ct.teacher_id = u)));
  end if;
  if public.is_admin() then
    r := r || jsonb_build_object('admin', jsonb_build_object(
      'teacher_apps', (select count(*) from teacher_applications where status = 'pending'),
      'doctor_apps', (select count(*) from practitioner_profiles where verification_status = 'pending'),
      'payments', (select count(*) from payments where status = 'pending'),
      'admissions', (select count(*) from admissions where status = 'submitted'),
      'tickets', (select count(*) from support_tickets where status = 'open'),
      'unassigned_cases', (select count(*) from patient_cases c where c.status = 'submitted' and c.doctor_id is null and not exists (select 1 from case_assignments a where a.case_id = c.id)),
      'users', (select count(*) from profiles),
      'courses', (select count(*) from courses),
      'enrollments', (select count(*) from enrollments)));
  elsif public.can_finance() then
    r := r || jsonb_build_object('finance', jsonb_build_object('payments', (select count(*) from payments where status = 'pending')));
  end if;
  return r;
end $$;
revoke execute on function public.dashboard_stats() from public, anon;

-- ============ D. Names for the doctor directory and appointments ============
create or replace function public.directory_doctors() returns table (user_id uuid, full_name text, qualification text, bio text)
language sql stable security definer set search_path=public as $$
  select pp.user_id, p.full_name, pp.qualification, pp.bio from practitioner_profiles pp join profiles p on p.id = pp.user_id
  where pp.verification_status = 'verified'
    and exists (select 1 from user_roles ur join roles r on r.id = ur.role_id where ur.user_id = pp.user_id and r.code = 'practitioner')
  order by p.full_name $$;
grant execute on function public.directory_doctors() to anon, authenticated;

create policy profiles_appointment_doctor on public.profiles for select using (exists (select 1 from appointments a where a.patient_id = profiles.id and a.practitioner_id = auth.uid()));
create policy profiles_appointment_patient on public.profiles for select using (exists (select 1 from appointments a where a.practitioner_id = profiles.id and a.patient_id = auth.uid()));
