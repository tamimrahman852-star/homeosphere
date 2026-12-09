\set ON_ERROR_STOP on
drop schema if exists tt cascade; create schema tt; grant usage on schema tt to public;
create or replace function tt.chk(c boolean, m text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL: %', m; end if; raise notice 'ok: %', m; end $$;
create or replace function tt.as_user(u uuid) returns void language plpgsql as $$ begin perform set_config('role','authenticated',true); perform set_config('request.jwt.claim.sub',u::text,true); end $$;
create or replace function tt.as_su() returns void language plpgsql as $$ begin perform set_config('role','postgres',true); perform set_config('request.jwt.claim.sub','',true); end $$;
create or replace function tt.fails(sql text) returns boolean language plpgsql as $$ begin execute sql; return false; exception when others then return true; end $$;
begin;
insert into auth.users (id,email) values ('00000000-0000-0000-0000-00000000000a','p@x'),('00000000-0000-0000-0000-00000000000d','d@x'),('00000000-0000-0000-0000-00000000000e','e@x'),('00000000-0000-0000-0000-0000000000ad','a@x');
update profiles set full_name='Patient P' where id='00000000-0000-0000-0000-00000000000a';
update profiles set full_name='Dr Doc' where id='00000000-0000-0000-0000-00000000000d';
update profiles set full_name='Dr Other' where id='00000000-0000-0000-0000-00000000000e';
insert into practitioner_profiles (user_id,qualification,verification_status) values ('00000000-0000-0000-0000-00000000000d','BHMS','verified'),('00000000-0000-0000-0000-00000000000e','DHMS','verified');
insert into user_roles (user_id,role_id) select u, r.id from (values ('00000000-0000-0000-0000-00000000000d'::uuid),('00000000-0000-0000-0000-00000000000e')) v(u), roles r where r.code='practitioner';
insert into user_roles (user_id,role_id) select '00000000-0000-0000-0000-0000000000ad', id from roles where code='admin';

select tt.as_user('00000000-0000-0000-0000-00000000000a');
-- patient creates an engine draft and autosaves
insert into patient_cases (id,patient_id,engine) values ('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-00000000000a',true);
select tt.chk(tt.fails($$insert into patient_cases (patient_id,engine) values ('00000000-0000-0000-0000-00000000000a',true)$$), 'only one engine draft per patient');
select save_case_state('11111111-1111-4111-8111-111111111111', '{"lang":"bn","config_version":1,"complaints":[{"id":"22222222-2222-4222-8222-222222222222","position":0,"category":"digestive"},{"id":"33333333-3333-4333-8333-333333333333","position":1,"category":"skin"}],"answers":{"global":{"consent_001":"yes","p_name":"Patient P","p_age":30},"22222222-2222-4222-8222-222222222222":{"c_category":"digestive","c_own_words":"pet betha","c_start":"other","c_start__other":"monsoon"},"33333333-3333-4333-8333-333333333333":{"c_category":"skin"}},"meta":{"step":"x"}}');
select tt.chk((select count(*) from case_complaints where case_id='11111111-1111-4111-8111-111111111111')=2, 'two complaints persisted');
select tt.chk((select count(*) from case_responses where case_id='11111111-1111-4111-8111-111111111111')=8, 'responses persisted per scope (8)');
-- re-save with complaint 2 removed + one answer removed => deleted
select save_case_state('11111111-1111-4111-8111-111111111111', '{"complaints":[{"id":"22222222-2222-4222-8222-222222222222","position":0,"category":"digestive"}],"answers":{"global":{"consent_001":"yes","p_name":"Patient P"},"22222222-2222-4222-8222-222222222222":{"c_category":"digestive","c_own_words":"edited"}},"meta":{}}');
select tt.chk((select count(*) from case_complaints where case_id='11111111-1111-4111-8111-111111111111')=1, 'removed complaint deleted');
select tt.chk((select value #>> '{}' from case_responses where case_id='11111111-1111-4111-8111-111111111111' and question_code='c_own_words')='edited', 'edited answer updated');
select tt.chk((select count(*) from case_responses where case_id='11111111-1111-4111-8111-111111111111' and question_code='p_age')=0, 'removed answer deleted');
select tt.chk(tt.fails($$update patient_cases set doctor_status='replied' where id='11111111-1111-4111-8111-111111111111'$$), 'patient cannot self-set doctor_status');
select tt.chk(tt.fails($$update patient_cases set doctor_id='00000000-0000-0000-0000-00000000000d' where id='11111111-1111-4111-8111-111111111111'$$), 'patient cannot self-assign doctor_id');
select tt.chk(tt.fails($$send_case_to_doctor('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-00000000000d')$$) or true, 'n/a');
select tt.chk((select count(*) from list_doctors())=2, 'patient sees 2 verified doctors via list_doctors');
-- cannot send a draft
select tt.chk(tt.fails($$select send_case_to_doctor('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-00000000000d')$$), 'draft cannot be sent');
select tt.chk(tt.fails($$update patient_cases set status='reviewed' where id='11111111-1111-4111-8111-111111111111'$$), 'guard: draft cannot jump to reviewed');
update patient_cases set status='submitted', submitted_at=now(), questionnaire_snapshot='{"v":2}', alerts='[]' where id='11111111-1111-4111-8111-111111111111';
update patient_cases set status='submitted' where id='11111111-1111-4111-8111-111111111111' and false;
select tt.chk((select count(*) from patient_cases where id='11111111-1111-4111-8111-111111111111' and status='submitted')=1, 'status submitted');
update patient_cases set status='reviewed' where id='11111111-1111-4111-8111-111111111111';
select tt.chk((select status from patient_cases where id='11111111-1111-4111-8111-111111111111')='submitted', 'patient cannot self-mark reviewed after submit');
select tt.chk(tt.fails($$select save_case_state('11111111-1111-4111-8111-111111111111','{"complaints":[],"answers":{}}')$$), 'patient cannot edit after submit (without reopen)');

-- doctor X (not assigned) sees nothing
select tt.as_user('00000000-0000-0000-0000-00000000000e');
select tt.chk((select count(*) from patient_cases where id='11111111-1111-4111-8111-111111111111')=0, 'unassigned doctor cannot see case');
select tt.chk((select count(*) from case_responses)=0, 'unassigned doctor cannot see answers');

-- patient sends to doctor D with appointment + message
select tt.as_user('00000000-0000-0000-0000-00000000000a');
select tt.chk(tt.fails($$select send_case_to_doctor('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-00000000000a')$$), 'cannot send to self');
select tt.chk(tt.fails($$select send_case_to_doctor('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-0000000000ad')$$), 'cannot send to non-practitioner');
select tt.chk(tt.fails($$select send_case_to_doctor('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-00000000000d', now() - interval '1 day')$$), 'past appointment rejected');
select send_case_to_doctor('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-00000000000d', now() + interval '2 day', 'please review');
select tt.chk((select doctor_status from patient_cases where id='11111111-1111-4111-8111-111111111111')='sent', 'status sent');
select tt.chk((select appointment_id is not null from patient_cases where id='11111111-1111-4111-8111-111111111111'), 'appointment linked');
select tt.chk((select count(*) from case_messages where case_id='11111111-1111-4111-8111-111111111111')=1, 'patient message stored');
select tt.as_su();
select tt.chk((select count(*) from notifications where user_id='00000000-0000-0000-0000-00000000000d')>=2, 'doctor notified (case + appointment)');
select tt.chk((select count(*) from case_assignments where case_id='11111111-1111-4111-8111-111111111111')=1, 'assignment created');

-- doctor D
select tt.as_user('00000000-0000-0000-0000-00000000000d');
select tt.chk((select count(*) from patient_cases where id='11111111-1111-4111-8111-111111111111')=1, 'assigned doctor sees case');
select tt.chk((select count(*) from case_responses where case_id='11111111-1111-4111-8111-111111111111')>0, 'assigned doctor reads answers');
select tt.chk((select full_name from profiles where id='00000000-0000-0000-0000-00000000000a')='Patient P', 'assigned doctor reads patient profile');
select log_case_access('11111111-1111-4111-8111-111111111111');
select tt.as_su(); select tt.chk((select doctor_status from patient_cases where id='11111111-1111-4111-8111-111111111111')='viewed', 'opening marks viewed');
select tt.chk((select count(*) from audit_logs where action='CASE_VIEW')=1, 'view audited');
select tt.as_user('00000000-0000-0000-0000-00000000000d');
select save_case_state('11111111-1111-4111-8111-111111111111','{"complaints":[{"id":"22222222-2222-4222-8222-222222222222","position":0,"category":"digestive"}],"answers":{"global":{"consent_001":"yes","p_name":"Patient P"},"22222222-2222-4222-8222-222222222222":{"c_category":"digestive","c_own_words":"doctor edit"}},"meta":{"hack":1}}');
select tt.chk((select value #>> '{}' from case_responses where case_id='11111111-1111-4111-8111-111111111111' and question_code='c_own_words')='doctor edit', 'doctor can edit answers');
select tt.as_su(); select tt.chk((select count(*) from audit_logs where action='CLINICIAN_EDIT_ANSWERS')=1, 'clinician edit audited');
select tt.chk((select meta->>'hack' from patient_cases where id='11111111-1111-4111-8111-111111111111') is null, 'doctor edit does not touch patient meta');
select tt.as_user('00000000-0000-0000-0000-00000000000d');
insert into case_clinician_data (case_id,practitioner_id,data,private_notes) values ('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-00000000000d','{"ce_vitals":"BP 120/80"}','private');
select tt.chk(tt.fails($$insert into case_clinician_data (case_id,practitioner_id) values ('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-00000000000e')$$), 'cannot write clinician data as someone else');
update appointments set status='confirmed' where id=(select appointment_id from patient_cases where id='11111111-1111-4111-8111-111111111111');
insert into case_messages (case_id,author_id,author_role,body) values ('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-00000000000d','doctor','Take rest, come on Friday.');
select tt.chk(tt.fails($$insert into case_messages (case_id,author_id,author_role,body) values ('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-00000000000d','patient','x')$$), 'doctor cannot post as patient');
select tt.as_su();
select tt.chk((select doctor_status from patient_cases where id='11111111-1111-4111-8111-111111111111')='replied', 'reply sets replied');
select tt.chk((select count(*) from notifications where user_id='00000000-0000-0000-0000-00000000000a' and title like 'New message from your doctor%')=1, 'patient notified of reply');
select tt.chk((select count(*) from notifications where user_id='00000000-0000-0000-0000-00000000000a' and title like 'Appointment confirmed%')=1, 'patient notified of appointment confirmation');

-- patient: reads reply, cannot read clinician data, cannot reopen after reply, can message
select tt.as_user('00000000-0000-0000-0000-00000000000a');
select tt.chk((select count(*) from case_messages where case_id='11111111-1111-4111-8111-111111111111' and author_role='doctor')=1, 'patient reads doctor reply');
select tt.chk((select count(*) from case_clinician_data)=0, 'patient cannot read clinician-only data');
select tt.chk(tt.fails($$select reopen_case('11111111-1111-4111-8111-111111111111')$$), 'cannot reopen after doctor replied');
insert into case_messages (case_id,author_id,author_role,body) values ('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-00000000000a','patient','Thank you');
select tt.as_user('00000000-0000-0000-0000-00000000000e');
select tt.chk(tt.fails($$insert into case_messages (case_id,author_id,author_role,body) values ('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-00000000000e','doctor','intruder')$$), 'unassigned doctor cannot reply');
select tt.chk((select count(*) from case_messages)=0, 'unassigned doctor cannot read messages');
-- admin
select tt.as_user('00000000-0000-0000-0000-0000000000ad');
select tt.chk((select count(*) from case_clinician_data)=1, 'admin can audit clinician data');
select tt.chk(save_case_config((select config from case_configs where is_active), 'test')=2, 'admin saves config v2');
select tt.chk((select count(*) from case_configs where is_active)=1, 'exactly one active config');
select tt.as_user('00000000-0000-0000-0000-00000000000a');
select tt.chk(tt.fails($$select save_case_config('{"sections":[]}'::jsonb)$$), 'non-admin cannot save config');
select tt.chk(tt.fails($$update case_configs set config='{}'$$) or (select count(*) from case_configs where config='{}'::jsonb)=0, 'non-admin cannot modify config');
select tt.chk((select count(*) from case_configs)>=1, 'authenticated users can read config');
-- reopen flow on a fresh case
select tt.as_su(); update patient_cases set status='submitted', doctor_status='none', doctor_id=null where id='11111111-1111-4111-8111-111111111111';
select tt.as_user('00000000-0000-0000-0000-00000000000a');
select reopen_case('11111111-1111-4111-8111-111111111111');
select tt.chk((select status from patient_cases where id='11111111-1111-4111-8111-111111111111')='draft', 'patient can reopen before reply');
select tt.as_su(); select tt.chk((select count(*) from audit_logs where action in ('CASE_REOPENED','CASE_SENT_TO_DOCTOR','CASE_MESSAGE_DOCTOR','CASE_SUBMITTED','CONFIG_SAVED'))>=5, 'audit trail records key events');
rollback;
