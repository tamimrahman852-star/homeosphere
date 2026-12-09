-- 0017: stricter manual payment submission + editing an application before it is paid/reviewed.

create or replace function public.submit_payment(p_invoice uuid, p_method text, p_sender text, p_txn text) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_inv invoices; v_adm admissions; v_id uuid; v_txn text := upper(regexp_replace(coalesce(p_txn,''), '\s', '', 'g')); v_snd text := regexp_replace(coalesce(p_sender,''), '[\s-]', '', 'g');
begin
  select * into v_inv from invoices where id = p_invoice and student_id = auth.uid();
  if not found then raise exception 'invoice not found'; end if;
  if v_inv.status = 'paid' then raise exception 'already paid'; end if;
  select * into v_adm from admissions where id = v_inv.admission_id;
  if v_adm.status <> 'submitted' then raise exception 'this application is not open for payment'; end if;
  if p_method not in ('bkash','nagad','rocket','upay','bank','other') then raise exception 'choose a payment method'; end if;
  if exists (select 1 from payments where invoice_id = p_invoice and status = 'pending') then raise exception 'a payment is already waiting for verification'; end if;
  if v_txn !~ '^[A-Z0-9]{4,40}$' then raise exception 'invalid transaction id'; end if;
  if p_method in ('bkash','nagad','rocket','upay') and v_snd !~ '^(\+?88)?01[3-9]\d{8}$' then raise exception 'enter the sender mobile number (01XXXXXXXXX)'; end if;
  if length(v_snd) < 4 then raise exception 'enter the sender number or account'; end if;
  insert into payments (invoice_id, user_id, method, sender_number, transaction_id, amount)
    values (p_invoice, auth.uid(), p_method, left(v_snd, 40), v_txn, v_inv.amount) returning id into v_id;
  perform public.notify_admins('Payment submitted', 'A student submitted a payment (' || p_method || ', txn ' || v_txn || ') and is waiting for verification.');
  return v_id;
end $$;

-- edit an application while it is still unpaid and under no review
create or replace function public.update_application(p_adm uuid, p_profile jsonb, p_answers jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path=public as $$
declare a admissions; f record; v_edu jsonb; v_clean jsonb := '{}'::jsonb; v_val text; e jsonb; v_wa text;
begin
  select * into a from admissions where id = p_adm and student_id = auth.uid() for update;
  if not found then raise exception 'application not found'; end if;
  if a.status <> 'submitted' then raise exception 'this application can no longer be edited'; end if;
  if exists (select 1 from invoices i where i.admission_id = p_adm and i.status = 'paid') or exists (select 1 from payments p join invoices i on i.id = p.invoice_id where i.admission_id = p_adm and p.status = 'pending') then
    raise exception 'this application can no longer be edited after payment'; end if;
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
  for f in select * from course_form_fields where course_id = a.course_id and is_active order by sort_order loop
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
  update admissions set name_en = trim(p_profile->>'name_en'), college_name = nullif(trim(coalesce(p_profile->>'current_institute','')),''), whatsapp = v_wa, form_data = v_clean, education_snapshot = v_edu,
    profile_snapshot = jsonb_build_object('father_name', p_profile->>'father_name', 'mother_name', p_profile->>'mother_name', 'dob', p_profile->>'dob', 'gender', p_profile->>'gender', 'address', p_profile->>'address', 'guardian_phone', p_profile->>'guardian_phone', 'name_bn', p_profile->>'name_bn'),
    note = nullif(left(trim(coalesce(p_answers->>'_note','')), 1000), '')
  where id = p_adm;
end $$;
revoke execute on function public.update_application(uuid, jsonb, jsonb) from public, anon;
