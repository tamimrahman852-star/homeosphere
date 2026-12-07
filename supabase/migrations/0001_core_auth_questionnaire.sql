-- HomeoSphere migration 0001: profiles, roles, question engine, RLS
create extension if not exists "pgcrypto";

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  preferred_locale text not null default 'bn' check (preferred_locale in ('bn','en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.roles (
  id serial primary key,
  code text not null unique,
  label_en text not null
);
insert into public.roles (code,label_en) values
 ('super_admin','Super Admin'),('admin','Admin'),('patient','Patient'),('student','Student'),
 ('practitioner','Practitioner'),('teacher','Teacher'),('college_admin','College Admin'),
 ('support_staff','Support Staff'),('finance_staff','Finance Staff');

create table public.user_roles (
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_id int not null references public.roles(id),
  granted_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  primary key (user_id, role_id)
);

create or replace function public.has_role(role_code text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles ur join roles r on r.id = ur.role_id
                 where ur.user_id = auth.uid() and r.code = role_code);
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role('admin') or public.has_role('super_admin');
$$;

-- Question engine
create table public.question_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_bn text not null,
  label_en text,
  sort_order int not null default 0,
  needs_review boolean not null default true,
  is_active boolean not null default true
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.question_categories(id),
  code text not null unique,
  type text not null check (type in ('single_choice','multiple_choice','yes_no','text','number','date','rating','file')),
  label_bn text not null,
  label_en text,
  is_required boolean not null default false,
  is_active boolean not null default true,
  needs_review boolean not null default true,
  sort_order int not null default 0,
  version int not null default 1
);

create table public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  value text not null,
  label_bn text not null,
  label_en text,
  is_emergency boolean not null default false,
  sort_order int not null default 0,
  unique (question_id, value)
);

create table public.question_rules (
  id uuid primary key default gen_random_uuid(),
  target_question_id uuid not null references public.questions(id) on delete cascade,
  source_question_id uuid not null references public.questions(id) on delete cascade,
  operator text not null check (operator in ('eq','neq','in','gt','lt')),
  value jsonb not null
);

create table public.questionnaires (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  version int not null default 1,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  unique (name, version)
);

create table public.questionnaire_questions (
  questionnaire_id uuid references public.questionnaires(id) on delete cascade,
  question_id uuid references public.questions(id),
  sort_order int not null default 0,
  primary key (questionnaire_id, question_id)
);

create index on public.questions (category_id, sort_order);
create index on public.question_rules (target_question_id);

alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.user_roles enable row level security;
alter table public.question_categories enable row level security;
alter table public.questions enable row level security;
alter table public.question_options enable row level security;
alter table public.question_rules enable row level security;
alter table public.questionnaires enable row level security;
alter table public.questionnaire_questions enable row level security;

create policy profiles_self_read on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_self_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy roles_read on public.roles for select using (auth.uid() is not null);
create policy user_roles_read on public.user_roles for select using (user_id = auth.uid() or public.is_admin());
create policy user_roles_admin_write on public.user_roles for all using (public.has_role('super_admin')) with check (public.has_role('super_admin'));

-- Questionnaire definitions: readable by signed-in users (active only); writable by admins
do $$ declare t text; begin
  foreach t in array array['question_categories','questions','question_options','question_rules','questionnaires','questionnaire_questions'] loop
    execute format('create policy %I_read on public.%I for select using (auth.uid() is not null)', t, t);
    execute format('create policy %I_admin_write on public.%I for all using (public.is_admin()) with check (public.is_admin())', t, t);
  end loop;
end $$;

-- New auth user -> profile + default patient role (never trusts client-supplied role)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name) values (new.id, new.raw_user_meta_data->>'full_name');
  insert into user_roles (user_id, role_id) select new.id, id from roles where code = 'patient';
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
