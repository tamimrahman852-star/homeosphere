create table public.course_teachers (course_id uuid references public.courses(id) on delete cascade, teacher_id uuid references public.profiles(id) on delete cascade, primary key (course_id, teacher_id));
create or replace function public.is_course_teacher(c uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists (select 1 from course_teachers where course_id = c and teacher_id = auth.uid()) $$;
create or replace function public.is_enrolled(c uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists (select 1 from enrollments where course_id = c and student_id = auth.uid()) $$;
create or replace function public.can_manage_course(c uuid) returns boolean language sql stable security definer set search_path=public as
$$ select public.is_admin() or public.is_course_teacher(c) $$;

create table public.lessons (id uuid primary key default gen_random_uuid(), course_id uuid not null references public.courses(id) on delete cascade,
  title text not null, kind text not null check (kind in ('video','pdf','text','live')), url text, body text, sort_order int not null default 0, created_at timestamptz not null default now());
create table public.lesson_progress (student_id uuid references public.profiles(id) on delete cascade, lesson_id uuid references public.lessons(id) on delete cascade, primary key (student_id, lesson_id));
create table public.assignments (id uuid primary key default gen_random_uuid(), course_id uuid not null references public.courses(id) on delete cascade, title text not null, description text, due_at timestamptz);
create table public.submissions (id uuid primary key default gen_random_uuid(), assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id), body text not null, grade numeric, feedback text, created_at timestamptz not null default now(), unique (assignment_id, student_id));
create table public.exams (id uuid primary key default gen_random_uuid(), course_id uuid not null references public.courses(id) on delete cascade, title text not null, pass_percent int not null default 50, is_published boolean not null default false);
create table public.exam_questions (id uuid primary key default gen_random_uuid(), exam_id uuid not null references public.exams(id) on delete cascade, prompt text not null, options jsonb not null, sort_order int not null default 0);
create table public.exam_answer_keys (question_id uuid primary key references public.exam_questions(id) on delete cascade, correct_index int not null);
create table public.exam_attempts (id uuid primary key default gen_random_uuid(), exam_id uuid not null references public.exams(id) on delete cascade, student_id uuid not null references public.profiles(id),
  answers jsonb not null, score int not null, total int not null, created_at timestamptz not null default now(), unique (exam_id, student_id));
create table public.certificates (id uuid primary key default gen_random_uuid(), course_id uuid not null references public.courses(id), student_id uuid not null references public.profiles(id),
  code text not null unique default encode(gen_random_bytes(8),'hex'), issued_at timestamptz not null default now(), unique (course_id, student_id));
create table public.notifications (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, title text not null, body text, is_read boolean not null default false, created_at timestamptz not null default now());
create table public.audit_logs (id bigserial primary key, actor uuid, action text not null, table_name text not null, record_id text, created_at timestamptz not null default now());
create table public.support_tickets (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, subject text not null, body text not null, status text not null default 'open' check (status in ('open','closed')), reply text, created_at timestamptz not null default now());
create table public.repertory_sources (id uuid primary key default gen_random_uuid(), name text not null, license_info text not null, created_at timestamptz not null default now());
create table public.repertory_categories (id uuid primary key default gen_random_uuid(), name_bn text not null, name_en text, kind text not null default 'general' check (kind in ('general','mental','physical','modality','time','location')));
create table public.repertory_entries (id uuid primary key default gen_random_uuid(), source_id uuid not null references public.repertory_sources(id), category_id uuid references public.repertory_categories(id), rubric text not null, note text);
create table public.case_annotations (id uuid primary key default gen_random_uuid(), case_id uuid not null references public.patient_cases(id) on delete cascade, practitioner_id uuid not null references public.profiles(id), entry_id uuid references public.repertory_entries(id), note text not null, created_at timestamptz not null default now());
create table public.medical_files (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, path text not null, original_name text not null, created_at timestamptz not null default now());

do $$ declare t text; begin foreach t in array array['course_teachers','lessons','lesson_progress','assignments','submissions','exams','exam_questions','exam_answer_keys','exam_attempts','certificates','notifications','audit_logs','support_tickets','repertory_sources','repertory_categories','repertory_entries','case_annotations','medical_files'] loop
 execute format('alter table public.%I enable row level security', t); end loop; end $$;

create policy ct_read on public.course_teachers for select using (teacher_id = auth.uid() or public.is_admin());
create policy ct_admin on public.course_teachers for all using (public.is_admin()) with check (public.is_admin());
create policy les_read on public.lessons for select using (public.is_enrolled(course_id) or public.can_manage_course(course_id));
create policy les_write on public.lessons for all using (public.can_manage_course(course_id)) with check (public.can_manage_course(course_id));
create policy lp_own on public.lesson_progress for all using (student_id = auth.uid()) with check (student_id = auth.uid() and exists (select 1 from lessons l where l.id = lesson_id and public.is_enrolled(l.course_id)));
create policy asg_read on public.assignments for select using (public.is_enrolled(course_id) or public.can_manage_course(course_id));
create policy asg_write on public.assignments for all using (public.can_manage_course(course_id)) with check (public.can_manage_course(course_id));
create policy sub_read on public.submissions for select using (student_id = auth.uid() or exists (select 1 from assignments a where a.id = assignment_id and public.can_manage_course(a.course_id)));
create policy sub_insert on public.submissions for insert with check (student_id = auth.uid() and grade is null and exists (select 1 from assignments a where a.id = assignment_id and public.is_enrolled(a.course_id)));
create policy sub_grade on public.submissions for update using (exists (select 1 from assignments a where a.id = assignment_id and public.can_manage_course(a.course_id)));
create policy ex_read on public.exams for select using ((is_published and public.is_enrolled(course_id)) or public.can_manage_course(course_id));
create policy ex_write on public.exams for all using (public.can_manage_course(course_id)) with check (public.can_manage_course(course_id));
create policy eq_read on public.exam_questions for select using (exists (select 1 from exams e where e.id = exam_id and ((e.is_published and public.is_enrolled(e.course_id)) or public.can_manage_course(e.course_id))));
create policy eq_write on public.exam_questions for all using (exists (select 1 from exams e where e.id = exam_id and public.can_manage_course(e.course_id))) with check (exists (select 1 from exams e where e.id = exam_id and public.can_manage_course(e.course_id)));
create policy ek_manage on public.exam_answer_keys for all using (exists (select 1 from exam_questions q join exams e on e.id = q.exam_id where q.id = question_id and public.can_manage_course(e.course_id))) with check (exists (select 1 from exam_questions q join exams e on e.id = q.exam_id where q.id = question_id and public.can_manage_course(e.course_id)));
create policy ea_read on public.exam_attempts for select using (student_id = auth.uid() or exists (select 1 from exams e where e.id = exam_id and public.can_manage_course(e.course_id)));
create policy cert_read on public.certificates for select using (student_id = auth.uid() or public.can_manage_course(course_id));
create policy notif_own on public.notifications for select using (user_id = auth.uid());
create policy notif_mark on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy audit_admin on public.audit_logs for select using (public.is_admin());
create policy tk_read on public.support_tickets for select using (user_id = auth.uid() or public.is_admin() or public.has_role('support_staff'));
create policy tk_insert on public.support_tickets for insert with check (user_id = auth.uid());
create policy tk_staff on public.support_tickets for update using (public.is_admin() or public.has_role('support_staff'));
create policy rs_read on public.repertory_sources for select using (auth.uid() is not null);
create policy rc_read on public.repertory_categories for select using (auth.uid() is not null);
create policy re_read on public.repertory_entries for select using (auth.uid() is not null);
create policy rs_admin on public.repertory_sources for all using (public.is_admin()) with check (public.is_admin());
create policy rc_admin on public.repertory_categories for all using (public.is_admin()) with check (public.is_admin());
create policy re_admin on public.repertory_entries for all using (public.is_admin()) with check (public.is_admin());
create policy an_read on public.case_annotations for select using (practitioner_id = auth.uid() or public.is_admin());
create policy an_insert on public.case_annotations for insert with check (practitioner_id = auth.uid() and public.is_verified_practitioner() and exists (select 1 from case_assignments a where a.case_id = case_annotations.case_id and a.practitioner_id = auth.uid()));
create policy mf_own on public.medical_files for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.notify(p_user uuid, p_title text, p_body text) returns void language sql security definer set search_path=public as
$$ insert into notifications (user_id, title, body) values (p_user, p_title, p_body) $$;
revoke execute on function public.notify(uuid,text,text) from public, anon, authenticated;

create or replace function public.trg_payment_notify() returns trigger language plpgsql security definer set search_path=public as $$
begin if new.status is distinct from old.status then perform public.notify(new.user_id, 'Payment ' || new.status, 'Transaction ' || new.transaction_id || ' is ' || new.status); end if; return new; end $$;
create trigger payment_notify after update on public.payments for each row execute function public.trg_payment_notify();
create or replace function public.trg_admission_notify() returns trigger language plpgsql security definer set search_path=public as $$
begin if new.status is distinct from old.status then perform public.notify(new.student_id, 'Admission ' || new.status, coalesce(new.rejection_reason, 'Your admission status changed.')); end if; return new; end $$;
create trigger admission_notify after update on public.admissions for each row execute function public.trg_admission_notify();
create or replace function public.trg_audit() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into audit_logs (actor, action, table_name, record_id) values (auth.uid(), tg_op, tg_table_name, coalesce((to_jsonb(new)->>'id'), (to_jsonb(new)->>'user_id'), '')); return new; end $$;
create trigger audit_payments after insert or update on public.payments for each row execute function public.trg_audit();
create trigger audit_admissions after update on public.admissions for each row execute function public.trg_audit();
create trigger audit_practitioners after update on public.practitioner_profiles for each row execute function public.trg_audit();
create trigger audit_user_roles after insert on public.user_roles for each row execute function public.trg_audit();

create or replace function public.submit_exam(p_exam uuid, p_answers jsonb) returns table (score int, total int, passed boolean)
language plpgsql security definer set search_path=public as $$
declare v_course uuid; v_pass int; s int := 0; t int := 0; r record; begin
  select course_id, pass_percent into v_course, v_pass from exams where id = p_exam and is_published;
  if v_course is null or not public.is_enrolled(v_course) then raise exception 'not allowed'; end if;
  for r in select q.id, k.correct_index from exam_questions q join exam_answer_keys k on k.question_id = q.id where q.exam_id = p_exam loop
    t := t + 1; if (p_answers ->> r.id::text)::int = r.correct_index then s := s + 1; end if; end loop;
  insert into exam_attempts (exam_id, student_id, answers, score, total) values (p_exam, auth.uid(), p_answers, s, t);
  return query select s, t, (t > 0 and s * 100 >= v_pass * t); end $$;

create or replace function public.issue_certificate(p_course uuid, p_student uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.can_manage_course(p_course) then raise exception 'forbidden'; end if;
  if not exists (select 1 from enrollments where course_id = p_course and student_id = p_student) then raise exception 'not enrolled'; end if;
  insert into certificates (course_id, student_id) values (p_course, p_student) on conflict do nothing;
  perform public.notify(p_student, 'Certificate issued', 'Your course certificate is available.'); end $$;

create or replace function public.assign_teacher(p_email text, p_course uuid) returns void language plpgsql security definer set search_path=public as $$
declare v uuid; begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select id into v from auth.users where lower(email) = lower(p_email);
  if v is null then raise exception 'no user with that email'; end if;
  insert into user_roles (user_id, role_id) select v, id from roles where code = 'teacher' on conflict do nothing;
  insert into course_teachers values (p_course, v) on conflict do nothing; end $$;

create or replace function public.admin_stats() returns jsonb language plpgsql stable security definer set search_path=public as $$
begin if not public.is_admin() then raise exception 'forbidden'; end if;
 return jsonb_build_object('patients', (select count(*) from user_roles ur join roles r on r.id=ur.role_id where r.code='patient'),
  'students', (select count(*) from user_roles ur join roles r on r.id=ur.role_id where r.code='student'),
  'pending_cases', (select count(*) from patient_cases where status='submitted'),
  'pending_payments', (select count(*) from payments where status='pending'),
  'active_courses', (select count(*) from courses where is_published),
  'applications', (select count(*) from admissions),
  'verified_practitioners', (select count(*) from practitioner_profiles where verification_status='verified'),
  'teachers', (select count(*) from user_roles ur join roles r on r.id=ur.role_id where r.code='teacher')); end $$;

-- private storage for patient documents (path: <user_id>/<file>)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('medical-files','medical-files',false,5242880, array['application/pdf','image/jpeg','image/png']) on conflict do nothing;
create policy mf_storage_own on storage.objects for all using (bucket_id='medical-files' and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id='medical-files' and (storage.foldername(name))[1] = auth.uid()::text);

create policy enr_teacher on public.enrollments for select using (public.is_course_teacher(course_id));
create policy profiles_teacher on public.profiles for select using (exists (select 1 from enrollments e join course_teachers ct on ct.course_id = e.course_id where e.student_id = profiles.id and ct.teacher_id = auth.uid()));
