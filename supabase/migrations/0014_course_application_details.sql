alter table public.admissions
  add column if not exists name_en text, add column if not exists college_name text,
  add column if not exists dhms_year text check (dhms_year in ('1','2','3','4','intern','other')),
  add column if not exists whatsapp text, add column if not exists class_930 boolean, add column if not exists note text;

drop function if exists public.apply_for_course(uuid);
create or replace function public.apply_for_course(p_course uuid, p_name_en text, p_college text, p_year text, p_whatsapp text, p_class_930 boolean, p_note text default null) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_adm uuid; v_fee numeric; begin
  if auth.uid() is null then raise exception 'login required'; end if;
  if length(trim(coalesce(p_name_en,''))) < 2 or length(trim(coalesce(p_college,''))) < 2 or length(trim(coalesce(p_whatsapp,''))) < 8 then raise exception 'please fill all required fields'; end if;
  select fee into v_fee from courses where id = p_course and is_published;
  if v_fee is null then raise exception 'course not available'; end if;
  insert into admissions (student_id, course_id, name_en, college_name, dhms_year, whatsapp, class_930, note)
    values (auth.uid(), p_course, trim(p_name_en), trim(p_college), p_year, trim(p_whatsapp), p_class_930, nullif(trim(coalesce(p_note,'')),'')) returning id into v_adm;
  insert into invoices (admission_id, student_id, amount, status) values (v_adm, auth.uid(), v_fee, case when v_fee = 0 then 'paid' else 'unpaid' end);
  insert into user_roles (user_id, role_id) select auth.uid(), id from roles where code='student' on conflict do nothing;
  perform public.notify_admins('New course application', 'A student applied for a course and is waiting for review.');
  return v_adm; end $$;
