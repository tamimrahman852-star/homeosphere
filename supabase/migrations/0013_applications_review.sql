alter table public.practitioner_profiles add column if not exists rejection_reason text, add column if not exists document_path text, add column if not exists updated_at timestamptz not null default now();

create table public.teacher_applications (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  qualification text not null, experience text, subjects text, document_path text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  rejection_reason text, reviewed_by uuid references public.profiles(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
alter table public.teacher_applications enable row level security;
create policy ta_read on public.teacher_applications for select using (user_id = auth.uid() or public.is_admin());
create policy ta_insert on public.teacher_applications for insert with check (user_id = auth.uid() and status = 'pending');
create policy ta_update_own on public.teacher_applications for update using (user_id = auth.uid() and status = 'rejected') with check (user_id = auth.uid() and status = 'pending');

-- practitioner reapply only after rejection
drop policy if exists pp_update_own on public.practitioner_profiles;
create policy pp_update_own on public.practitioner_profiles for update using (user_id = auth.uid() and verification_status = 'rejected') with check (user_id = auth.uid() and verification_status = 'pending');

create or replace function public.notify_admins(p_title text, p_body text) returns void language sql security definer set search_path=public as $$
  insert into notifications (user_id, title, body)
  select distinct ur.user_id, p_title, p_body from user_roles ur join roles r on r.id = ur.role_id where r.code in ('admin','super_admin') $$;
revoke execute on function public.notify_admins(text,text) from public, anon, authenticated;

create or replace function public.trg_application_submitted() returns trigger language plpgsql security definer set search_path=public as $$
declare st text; label text; begin
  st := coalesce(to_jsonb(new)->>'status', to_jsonb(new)->>'verification_status');
  label := case tg_table_name when 'teacher_applications' then 'Teacher' else 'Practitioner' end;
  if st = 'pending' then perform public.notify_admins(label || ' application received', 'A new ' || lower(label) || ' application is waiting for review.'); end if;
  return new; end $$;
create trigger teacher_app_submitted after insert or update of status on public.teacher_applications for each row when (new.status = 'pending') execute function public.trg_application_submitted();
create trigger practitioner_app_submitted after insert or update of verification_status on public.practitioner_profiles for each row when (new.verification_status = 'pending') execute function public.trg_application_submitted();

drop function if exists public.verify_practitioner(uuid, boolean);
create or replace function public.verify_practitioner(p_user uuid, p_ok boolean, p_reason text default null) returns void
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update practitioner_profiles set verification_status = case when p_ok then 'verified' else 'rejected' end,
    rejection_reason = case when p_ok then null else coalesce(nullif(trim(p_reason),''), 'Not approved') end, verified_by = auth.uid(), updated_at = now() where user_id = p_user;
  if not found then raise exception 'application not found'; end if;
  if p_ok then insert into user_roles (user_id, role_id) select p_user, id from roles where code='practitioner' on conflict do nothing;
  else delete from user_roles where user_id = p_user and role_id = (select id from roles where code='practitioner'); end if;
  perform public.notify(p_user, case when p_ok then 'Practitioner application approved' else 'Practitioner application rejected' end,
    case when p_ok then 'You are now a verified practitioner.' else coalesce(nullif(trim(p_reason),''), 'Not approved') end);
end $$;

create or replace function public.review_teacher(p_user uuid, p_ok boolean, p_reason text default null) returns void
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update teacher_applications set status = case when p_ok then 'approved' else 'rejected' end,
    rejection_reason = case when p_ok then null else coalesce(nullif(trim(p_reason),''), 'Not approved') end, reviewed_by = auth.uid(), updated_at = now() where user_id = p_user;
  if not found then raise exception 'application not found'; end if;
  if p_ok then insert into user_roles (user_id, role_id) select p_user, id from roles where code='teacher' on conflict do nothing;
  elsif not exists (select 1 from course_teachers where teacher_id = p_user) then delete from user_roles where user_id = p_user and role_id = (select id from roles where code='teacher'); end if;
  perform public.notify(p_user, case when p_ok then 'Teacher application approved' else 'Teacher application rejected' end,
    case when p_ok then 'You are approved as a teacher. An admin will assign your courses.' else coalesce(nullif(trim(p_reason),''), 'Not approved') end);
end $$;

-- private credentials bucket: owner folder; admins can read
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('credentials','credentials',false,5242880, array['application/pdf','image/jpeg','image/png']) on conflict do nothing;
create policy cred_own on storage.objects for all using (bucket_id='credentials' and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id='credentials' and (storage.foldername(name))[1] = auth.uid()::text);
create policy cred_admin_read on storage.objects for select using (bucket_id='credentials' and public.is_admin());
