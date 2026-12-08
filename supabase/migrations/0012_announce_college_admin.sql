-- Teacher/admin announcements -> in-app notifications to enrolled students
create or replace function public.announce_course(p_course uuid, p_title text, p_body text) returns int
language plpgsql security definer set search_path=public as $$
declare n int; begin
  if not public.can_manage_course(p_course) then raise exception 'forbidden'; end if;
  insert into notifications (user_id, title, body) select student_id, p_title, p_body from enrollments where course_id = p_course;
  get diagnostics n = row_count; return n; end $$;

-- College admin role
create table public.college_admins (user_id uuid references public.profiles(id) on delete cascade, college_id uuid references public.colleges(id) on delete cascade, primary key (user_id, college_id));
alter table public.college_admins enable row level security;
create or replace function public.is_college_admin(c uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists (select 1 from college_admins where college_id = c and user_id = auth.uid()) $$;
create policy ca_self_read on public.college_admins for select using (user_id = auth.uid() or public.is_admin());
create policy ca_admin_write on public.college_admins for all using (public.is_admin()) with check (public.is_admin());
create policy colleges_ca_read on public.colleges for select using (public.is_college_admin(id));
create policy colleges_ca_update on public.colleges for update using (public.is_college_admin(id)) with check (public.is_college_admin(id));
create policy courses_ca_read on public.courses for select using (college_id is not null and public.is_college_admin(college_id));
create policy courses_ca_write on public.courses for insert with check (college_id is not null and public.is_college_admin(college_id));
create policy courses_ca_update on public.courses for update using (college_id is not null and public.is_college_admin(college_id)) with check (college_id is not null and public.is_college_admin(college_id));
create policy adm_ca_read on public.admissions for select using (exists (select 1 from courses c where c.id = course_id and c.college_id is not null and public.is_college_admin(c.college_id)));

create or replace function public.assign_college_admin(p_email text, p_college uuid) returns void language plpgsql security definer set search_path=public as $$
declare v uuid; begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select id into v from auth.users where lower(email) = lower(p_email);
  if v is null then raise exception 'no user with that email'; end if;
  insert into user_roles (user_id, role_id) select v, id from roles where code = 'college_admin' on conflict do nothing;
  insert into college_admins values (v, p_college) on conflict do nothing; end $$;
