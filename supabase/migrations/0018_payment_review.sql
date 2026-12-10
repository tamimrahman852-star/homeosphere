-- 0018: dedicated payment verification: rejection reason, student notification, audit, finance queue.
alter table public.payments
  add column if not exists rejection_reason text,
  add column if not exists reviewed_at timestamptz;

drop function if exists public.review_payment(uuid, boolean);
create or replace function public.review_payment(p_payment uuid, p_ok boolean, p_reason text default null) returns void
language plpgsql security definer set search_path=public as $$
declare v_p payments; v_title text; v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  if not public.can_finance() then raise exception 'forbidden'; end if;
  select * into v_p from payments where id = p_payment and status = 'pending' for update;
  if not found then raise exception 'payment is not pending (already reviewed?)'; end if;
  if not p_ok and v_reason is null then v_reason := 'Payment could not be verified'; end if;
  update payments set status = case when p_ok then 'verified' else 'rejected' end, reviewed_by = auth.uid(), reviewed_at = now(), rejection_reason = case when p_ok then null else v_reason end
    where id = p_payment;
  if p_ok then update invoices set status = 'paid' where id = v_p.invoice_id; end if;
  select c.title into v_title from invoices i join admissions a on a.id = i.admission_id join courses c on c.id = a.course_id where i.id = v_p.invoice_id;
  perform public.notify(v_p.user_id, case when p_ok then 'Payment verified' else 'Payment rejected' end,
    case when p_ok then 'Your payment for "' || coalesce(v_title, 'the course') || '" was verified.'
         else 'Your payment (TrxID ' || v_p.transaction_id || ') for "' || coalesce(v_title, 'the course') || '" was rejected: ' || v_reason || '. Please submit the correct details.' end);
  insert into audit_logs (actor, action, table_name, record_id) values (auth.uid(), case when p_ok then 'PAYMENT_VERIFIED' else 'PAYMENT_REJECTED' end, 'payments', p_payment::text);
end $$;
revoke execute on function public.review_payment(uuid, boolean, text) from public, anon;

-- payment queue for admins and finance staff (they cannot read admissions/profiles directly)
create or replace function public.finance_payments(p_status text default 'pending', p_q text default null, p_limit int default 100)
returns table (id uuid, status text, method text, sender_number text, transaction_id text, amount numeric, created_at timestamptz, reviewed_at timestamptz,
               rejection_reason text, admission_id uuid, admission_status text, student_name text, whatsapp text, course_id uuid, course_title text)
language sql stable security definer set search_path=public as $$
  select p.id, p.status, p.method, p.sender_number, p.transaction_id, p.amount, p.created_at, p.reviewed_at, p.rejection_reason,
         a.id, a.status, a.name_en, a.whatsapp, c.id, c.title
  from payments p join invoices i on i.id = p.invoice_id join admissions a on a.id = i.admission_id join courses c on c.id = a.course_id
  where public.can_finance() and (p_status = 'all' or p.status = p_status)
    and (nullif(trim(coalesce(p_q, '')), '') is null or p.transaction_id ilike '%' || trim(p_q) || '%' or p.sender_number ilike '%' || trim(p_q) || '%'
         or a.name_en ilike '%' || trim(p_q) || '%' or c.title ilike '%' || trim(p_q) || '%' or a.whatsapp ilike '%' || trim(p_q) || '%')
  order by case when p.status = 'pending' then 0 else 1 end, case when p.status = 'pending' then p.created_at end asc, p.created_at desc
  limit least(coalesce(p_limit, 100), 300) $$;
revoke execute on function public.finance_payments(text, text, int) from public, anon;

create or replace function public.finance_payment_counts() returns table (status text, n bigint)
language sql stable security definer set search_path=public as $$
  select p.status, count(*) from payments p where public.can_finance() group by p.status $$;
revoke execute on function public.finance_payment_counts() from public, anon;

-- verified/rejected notifications are sent by review_payment (with the reason); keep the trigger for other status changes only
create or replace function public.trg_payment_notify() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status is distinct from old.status and new.status not in ('verified', 'rejected') then
    perform public.notify(new.user_id, 'Payment ' || new.status, 'Transaction ' || new.transaction_id || ' is ' || new.status);
  end if;
  return new; end $$;
