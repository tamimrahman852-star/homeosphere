-- Owner becomes super_admin; super_admin manages staff roles and duties
create table public.staff_duties (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  duties text not null,
  updated_at timestamptz not null default now()
);
alter table public.staff_duties enable row level security;
create policy sd_read on public.staff_duties for select using (user_id = auth.uid() or public.has_role('super_admin'));

-- Owner account: granted only after the email address is confirmed
create or replace function public.grant_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) = 'tamimrahman852@gmail.com' and new.email_confirmed_at is not null then
    insert into user_roles (user_id, role_id) select new.id, id from roles where code = 'super_admin' on conflict do nothing;
  end if;
  return new;
end $$;
-- name sorts after on_auth_user_created so the profile row already exists
create trigger zz_grant_owner after insert or update of email, email_confirmed_at on auth.users
  for each row execute function public.grant_owner();

insert into public.user_roles (user_id, role_id)
  select u.id, r.id from auth.users u join public.profiles p on p.id = u.id, public.roles r
  where lower(u.email) = 'tamimrahman852@gmail.com' and u.email_confirmed_at is not null and r.code = 'super_admin'
  on conflict do nothing;

create or replace function public.set_staff_role(p_email text, p_role text, p_grant boolean, p_duties text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v uuid; begin
  if not public.has_role('super_admin') then raise exception 'forbidden'; end if;
  if p_role not in ('admin','finance_staff','support_staff') then raise exception 'role not allowed'; end if;
  select u.id into v from auth.users u where lower(u.email) = lower(trim(p_email)) and u.email_confirmed_at is not null;
  if v is null then raise exception 'no confirmed user with that email'; end if;
  if p_grant then
    insert into user_roles (user_id, role_id, granted_by) select v, id, auth.uid() from roles where code = p_role on conflict do nothing;
    if nullif(trim(p_duties), '') is not null then
      insert into staff_duties (user_id, duties) values (v, trim(p_duties))
        on conflict (user_id) do update set duties = excluded.duties, updated_at = now();
    end if;
  else
    delete from user_roles where user_id = v and role_id = (select id from roles where code = p_role);
    insert into audit_logs (actor, action, table_name, record_id) values (auth.uid(), 'DELETE', 'user_roles', v::text);
    delete from staff_duties where user_id = v and not exists (select 1 from user_roles ur join roles r on r.id = ur.role_id
      where ur.user_id = v and r.code in ('super_admin','admin','finance_staff','support_staff'));
  end if;
end $$;

create or replace function public.list_staff() returns table (email text, full_name text, roles text[], duties text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role('super_admin') then raise exception 'forbidden'; end if;
  return query select u.email::text, p.full_name, array_agg(r.code order by r.code), d.duties
    from user_roles ur join roles r on r.id = ur.role_id join auth.users u on u.id = ur.user_id
    join profiles p on p.id = ur.user_id left join staff_duties d on d.user_id = ur.user_id
    where r.code in ('super_admin','admin','finance_staff','support_staff')
    group by u.email, p.full_name, d.duties order by u.email;
end $$;
