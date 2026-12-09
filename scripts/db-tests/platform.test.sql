\set ON_ERROR_STOP on
begin;
insert into auth.users (id,email) values ('00000000-0000-0000-0000-0000000000b1','s1@x'),('00000000-0000-0000-0000-0000000000b2','s2@x'),('00000000-0000-0000-0000-0000000000b3','s3@x'),('00000000-0000-0000-0000-0000000000d1','d@x'),('00000000-0000-0000-0000-0000000000ad','a@x'),('00000000-0000-0000-0000-0000000000f1','f@x'),('00000000-0000-0000-0000-0000000000c1','t@x');
update profiles set full_name='Dr Doc' where id='00000000-0000-0000-0000-0000000000d1';
update profiles set full_name='Teacher T' where id='00000000-0000-0000-0000-0000000000c1';
insert into practitioner_profiles (user_id,qualification,verification_status) values ('00000000-0000-0000-0000-0000000000d1','BHMS','verified');
insert into user_roles (user_id,role_id) select '00000000-0000-0000-0000-0000000000d1', id from roles where code='practitioner';
insert into user_roles (user_id,role_id) select '00000000-0000-0000-0000-0000000000ad', id from roles where code='admin';
insert into user_roles (user_id,role_id) select '00000000-0000-0000-0000-0000000000f1', id from roles where code='finance_staff';
insert into user_roles (user_id,role_id) select '00000000-0000-0000-0000-0000000000c1', id from roles where code='teacher';

select tt.as_user('00000000-0000-0000-0000-0000000000ad');
insert into courses (id,title,description,fee,is_published,seats,auto_approve,admissions_open,application_deadline,mode,level,duration_text) values
 ('c0000000-0000-4000-8000-000000000001','Course A (auto)','d',500,true,2,true,true,current_date+10,'online','beginner','3 months'),
 ('c0000000-0000-4000-8000-000000000002','Course B (manual)','d',300,true,null,false,true,null,'online','all',null),
 ('c0000000-0000-4000-8000-000000000003','Free course','d',0,true,null,true,true,null,'online','all',null),
 ('c0000000-0000-4000-8000-000000000004','Closed course','d',100,true,null,false,false,null,'online','all',null),
 ('c0000000-0000-4000-8000-000000000005','Expired course','d',100,true,null,false,true,current_date-1,'online','all',null);
insert into course_form_fields (course_id,sort_order,field_key,label_bn,label_en,type,required,options) values
 ('c0000000-0000-4000-8000-000000000001',1,'batch','ব্যাচ','Batch','select',true,'["morning","night"]'),
 ('c0000000-0000-4000-8000-000000000001',2,'why','কেন','Why join','textarea',false,'[]');
insert into course_teachers (course_id,teacher_id) values ('c0000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-0000000000c1');

-- student 1 applies
select tt.as_user('00000000-0000-0000-0000-0000000000b1');
select tt.chk((select count(*) from course_instructors('c0000000-0000-4000-8000-000000000001'))=1, 'student sees course instructors');
select tt.chk((select course_seats_left('c0000000-0000-4000-8000-000000000001'))=2, 'seats left = 2');
select tt.chk(tt.fails($$select apply_course('c0000000-0000-4000-8000-000000000001','{"name_en":"S One","whatsapp":"01711111111","dob":"2000-01-01","gender":"male","address":"Dhaka","education":[]}','{"batch":"night"}')$$), 'education required');
select tt.chk(tt.fails($$select apply_course('c0000000-0000-4000-8000-000000000001','{"name_en":"S One","whatsapp":"123","dob":"2000-01-01","gender":"male","address":"Dhaka","education":[{"level":"SSC","institute":"XY School","year":"2015"}]}','{"batch":"night"}')$$), 'bad whatsapp rejected');
select tt.chk(tt.fails($$select apply_course('c0000000-0000-4000-8000-000000000001','{"name_en":"S One","whatsapp":"01711111111","dob":"2000-01-01","gender":"male","address":"Dhaka","education":[{"level":"SSC","institute":"XY School","year":"2015"}]}','{}')$$), 'required custom field enforced');
select tt.chk(tt.fails($$select apply_course('c0000000-0000-4000-8000-000000000001','{"name_en":"S One","whatsapp":"01711111111","dob":"2000-01-01","gender":"male","address":"Dhaka","education":[{"level":"SSC","institute":"XY School","year":"2015"}]}','{"batch":"evening"}')$$), 'invalid select option rejected');
select tt.chk(tt.fails($$select apply_course('c0000000-0000-4000-8000-000000000004','{"name_en":"S One","whatsapp":"01711111111","dob":"2000-01-01","gender":"male","address":"Dhaka","education":[{"level":"SSC","institute":"XY School","year":"2015"}]}','{}')$$), 'closed admissions rejected');
select tt.chk(tt.fails($$select apply_course('c0000000-0000-4000-8000-000000000005','{"name_en":"S One","whatsapp":"01711111111","dob":"2000-01-01","gender":"male","address":"Dhaka","education":[{"level":"SSC","institute":"XY School","year":"2015"}]}','{}')$$), 'deadline passed rejected');
create temp table ctx(k text primary key, v text); grant all on ctx to public;
insert into ctx select 'adm1', apply_course('c0000000-0000-4000-8000-000000000001','{"name_en":"S One","whatsapp":"017-1111 1111","dob":"2000-01-01","gender":"male","address":"Dhaka","education":[{"level":"SSC","institute":"XY School","year":"2015","gpa":"5.00"},{"level":"HSC","institute":"YZ College","year":"2017"}]}','{"batch":"night","why":"learn","hack":"x"}')::text;
select tt.chk((select count(*) from admissions where student_id='00000000-0000-0000-0000-0000000000b1')=1, 'admission created');
select tt.chk((select form_data ? 'hack' from admissions where student_id='00000000-0000-0000-0000-0000000000b1') = false and (select form_data->>'batch' from admissions where student_id='00000000-0000-0000-0000-0000000000b1')='night', 'custom answers stored, unknown keys dropped');
select tt.chk((select jsonb_array_length(education_snapshot) from admissions where student_id='00000000-0000-0000-0000-0000000000b1')=2, 'education snapshot stored');
select tt.chk((select whatsapp from student_profiles where user_id='00000000-0000-0000-0000-0000000000b1')='01711111111', 'whatsapp normalised, profile saved');
select tt.chk((select status from invoices where student_id='00000000-0000-0000-0000-0000000000b1')='unpaid', 'invoice unpaid');
select tt.chk(tt.fails($$select apply_course('c0000000-0000-4000-8000-000000000001','{"name_en":"S One","whatsapp":"01711111111","dob":"2000-01-01","gender":"male","address":"Dhaka","education":[{"level":"SSC","institute":"XY School","year":"2015"}]}','{"batch":"night"}')$$), 'duplicate application rejected');
-- pay
select submit_payment((select id from invoices where student_id='00000000-0000-0000-0000-0000000000b1'),'bkash','01711111111','TXN1');
select tt.as_user('00000000-0000-0000-0000-0000000000b2');
select tt.chk((select count(*) from student_profiles)=0, 'student cannot read others profiles');
insert into ctx select 'adm2', apply_course('c0000000-0000-4000-8000-000000000001','{"name_en":"S Two","whatsapp":"01722222222","dob":"2001-01-01","gender":"female","address":"Dhaka","education":[{"level":"HSC","institute":"YZ College","year":"2018"}]}','{"batch":"morning"}')::text;
select tt.as_user('00000000-0000-0000-0000-0000000000b3');
select tt.chk((select course_seats_left('c0000000-0000-4000-8000-000000000001'))=0, 'seats exhausted');
select tt.chk(tt.fails($$select apply_course('c0000000-0000-4000-8000-000000000001','{"name_en":"S Three","whatsapp":"01733333333","dob":"2001-01-01","gender":"male","address":"Dhaka","education":[{"level":"HSC","institute":"YZ College","year":"2018"}]}','{"batch":"night"}')$$), 'no seats left rejected');
-- free course auto-enrols immediately
select apply_course('c0000000-0000-4000-8000-000000000003','{"name_en":"S Three","whatsapp":"01733333333","dob":"2001-01-01","gender":"male","address":"Dhaka","education":[{"level":"HSC","institute":"YZ College","year":"2018"}]}','{}');
select tt.chk((select count(*) from enrollments where student_id='00000000-0000-0000-0000-0000000000b3' and course_id='c0000000-0000-4000-8000-000000000003')=1, 'free auto-approve course enrols immediately');
select tt.chk((select count(*) from user_roles ur join roles r on r.id=ur.role_id where ur.user_id='00000000-0000-0000-0000-0000000000b3' and r.code='student')=1, 'student role granted');
-- finance verifies payment => auto enrol (course A auto_approve)
select tt.as_user('00000000-0000-0000-0000-0000000000f1');
select review_payment((select id from payments where transaction_id='TXN1'), true);
select tt.as_su();
select tt.chk((select status from admissions where student_id='00000000-0000-0000-0000-0000000000b1' and course_id='c0000000-0000-4000-8000-000000000001')='approved', 'verified payment auto-approves admission');
select tt.chk((select count(*) from enrollments where student_id='00000000-0000-0000-0000-0000000000b1' and course_id='c0000000-0000-4000-8000-000000000001')=1, 'auto enrolment created');
-- manual course: paid but stays submitted until admin approves
select tt.as_user('00000000-0000-0000-0000-0000000000b1');
select apply_course('c0000000-0000-4000-8000-000000000002','{"name_en":"S One","whatsapp":"01711111111","dob":"2000-01-01","gender":"male","address":"Dhaka","education":[{"level":"SSC","institute":"XY School","year":"2015"}]}','{}');
select submit_payment((select i.id from invoices i join admissions a on a.id=i.admission_id where a.course_id='c0000000-0000-4000-8000-000000000002' and i.student_id='00000000-0000-0000-0000-0000000000b1'),'nagad','01711111111','TXN2');
select tt.as_user('00000000-0000-0000-0000-0000000000ad');
select tt.chk(tt.fails($$select review_admission((select id from admissions where course_id='c0000000-0000-4000-8000-000000000002'), true, null)$$), 'cannot approve before payment verified');
select review_payment((select id from payments where transaction_id='TXN2'), true);
select tt.chk((select status from admissions where course_id='c0000000-0000-4000-8000-000000000002')='submitted', 'manual course not auto-approved');
select review_admission((select id from admissions where course_id='c0000000-0000-4000-8000-000000000002'), true, null);
select tt.chk((select count(*) from enrollments where course_id='c0000000-0000-4000-8000-000000000002')=1, 'admin approval enrols');
select tt.chk((select count(*) from student_profiles)=3, 'admin can read student profiles');


-- payment + edit flow (student 3 on manual course B)
select tt.as_user('00000000-0000-0000-0000-0000000000b3');
insert into ctx select 'adm3', apply_course('c0000000-0000-4000-8000-000000000002','{"name_en":"S Three","whatsapp":"01733333333","dob":"2001-01-01","gender":"male","address":"Dhaka","education":[{"level":"HSC","institute":"YZ College","year":"2018"}]}','{}')::text;
select update_application((select v::uuid from ctx where k='adm3'),'{"name_en":"S Three Edited","whatsapp":"01733333333","dob":"2001-01-01","gender":"male","address":"Chittagong","education":[{"level":"HSC","institute":"YZ College","year":"2018"},{"level":"SSC / Dakhil","institute":"AB School","year":"2016"}]}','{"_note":"edited"}');
select tt.chk((select name_en||address from (select a.name_en, a.profile_snapshot->>'address' as address from admissions a where a.id=(select v::uuid from ctx where k='adm3')) x)='S Three EditedChittagong' and (select jsonb_array_length(education_snapshot) from admissions where id=(select v::uuid from ctx where k='adm3'))=2, 'student can edit application before payment');
select tt.chk((select education from student_profiles where user_id='00000000-0000-0000-0000-0000000000b3') @> '[{"level":"SSC / Dakhil"}]'::jsonb, 'edited education saved to reusable profile');
select tt.chk(tt.fails($$select submit_payment((select i.id from invoices i where i.admission_id=(select v::uuid from ctx where k='adm3')),'bkash','01733333333','ab')$$), 'short transaction id rejected');
select tt.chk(tt.fails($$select submit_payment((select i.id from invoices i where i.admission_id=(select v::uuid from ctx where k='adm3')),'bkash','123','TXN3333')$$), 'invalid sender mobile rejected');
select tt.chk(tt.fails($$select submit_payment((select i.id from invoices i where i.admission_id=(select v::uuid from ctx where k='adm3')),'paypal','01733333333','TXN3333')$$), 'unknown method rejected');
select submit_payment((select i.id from invoices i where i.admission_id=(select v::uuid from ctx where k='adm3')),'bkash','017-3333 3333',' txn 3333 ');
select tt.chk((select transaction_id from payments where user_id='00000000-0000-0000-0000-0000000000b3' and method='bkash')='TXN3333', 'transaction id normalised');
select tt.chk(tt.fails($$select submit_payment((select i.id from invoices i where i.admission_id=(select v::uuid from ctx where k='adm3')),'nagad','01733333333','TXN4444')$$), 'second pending payment rejected');
select tt.chk(tt.fails($$select update_application((select v::uuid from ctx where k='adm3'),'{"name_en":"X Y","whatsapp":"01733333333","dob":"2001-01-01","gender":"male","address":"Dhaka","education":[{"level":"HSC","institute":"YZ College","year":"2018"}]}','{}')$$), 'cannot edit after payment submitted');
select tt.as_user('00000000-0000-0000-0000-0000000000b1');
select tt.chk(tt.fails($$select update_application((select v::uuid from ctx where k='adm3'),'{"name_en":"Hack Er","whatsapp":"01733333333","dob":"2001-01-01","gender":"male","address":"Dhaka","education":[{"level":"HSC","institute":"YZ College","year":"2018"}]}','{}')$$), 'cannot edit someone elses application');
select tt.as_user('00000000-0000-0000-0000-0000000000ad');
select review_payment((select id from payments where transaction_id='TXN3333'), false);
select tt.as_user('00000000-0000-0000-0000-0000000000b3');
select submit_payment((select i.id from invoices i where i.admission_id=(select v::uuid from ctx where k='adm3')),'nagad','01733333333','TXN5555');
select tt.chk((select count(*) from payments where user_id='00000000-0000-0000-0000-0000000000b3')=2, 'student can resubmit after a rejected payment');

-- dashboards
select tt.as_user('00000000-0000-0000-0000-0000000000b1');
select tt.chk((dashboard_stats()->'student'->>'enrolled')::int=2, 'student stats: enrolled=2');
select tt.chk(dashboard_stats() ? 'admin' = false and dashboard_stats() ? 'doctor' = false and dashboard_stats() ? 'teacher' = false, 'student sees no admin/doctor/teacher stats');
select tt.as_user('00000000-0000-0000-0000-0000000000c1');
select tt.chk((dashboard_stats()->'teacher'->>'courses')::int=1 and (dashboard_stats()->'teacher'->>'students')::int=1, 'teacher stats: 1 course, 1 student');
select tt.as_user('00000000-0000-0000-0000-0000000000ad');
select tt.chk((dashboard_stats()->'admin'->>'users')::int>=7, 'admin stats present');
select tt.as_user('00000000-0000-0000-0000-0000000000f1');
select tt.chk(dashboard_stats() ? 'finance' and dashboard_stats() ? 'admin' = false, 'finance staff gets finance stats only');

-- chat + doctor dashboard
select tt.as_user('00000000-0000-0000-0000-0000000000b2');
insert into patient_cases (id,patient_id,engine) values ('d0000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-0000000000b2',true);
update patient_cases set status='submitted', submitted_at=now(), alerts='[{"id":"SA_CHEST"}]' where id='d0000000-0000-4000-8000-000000000001';
select send_case_to_doctor('d0000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-0000000000d1');
select tt.chk((select count(*) from chat_inbox())=1, 'patient inbox has conversation');
select tt.as_user('00000000-0000-0000-0000-0000000000d1');
select tt.chk((dashboard_stats()->'doctor'->>'new_cases')::int=1 and (dashboard_stats()->'doctor'->>'urgent')::int=1, 'doctor stats: 1 new case, 1 urgent');
select tt.chk((select count(*) from chat_inbox())=1, 'doctor inbox has conversation');
select tt.as_user('00000000-0000-0000-0000-0000000000b2');
insert into case_messages (case_id,author_id,author_role,body) values ('d0000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-0000000000b2','patient','hello doctor');
insert into case_messages (case_id,author_id,author_role,body) values ('d0000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-0000000000b2','patient','one more thing');
select tt.as_user('00000000-0000-0000-0000-0000000000d1');
select tt.chk((select unread from chat_unread() where case_id='d0000000-0000-4000-8000-000000000001')=2, 'doctor sees 2 unread patient messages');
select tt.as_su();
select tt.chk((select count(*) from notifications where user_id='00000000-0000-0000-0000-0000000000d1' and title='New message from patient')=1, 'chat notifications are not spammed');
select tt.as_user('00000000-0000-0000-0000-0000000000d1');
select mark_case_read('d0000000-0000-4000-8000-000000000001');
select tt.chk((select count(*) from chat_unread())=0, 'mark read clears unread');
insert into case_messages (case_id,author_id,author_role,body) values ('d0000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-0000000000d1','doctor','Please describe more');
select tt.as_user('00000000-0000-0000-0000-0000000000b2');
select tt.chk((select unread from chat_unread())=1, 'patient sees doctor reply unread');
select tt.chk((dashboard_stats()->'patient'->>'unread')::int=1 and (dashboard_stats()->'patient'->>'replied')::int=1, 'patient stats reflect reply');
select tt.chk((select last_body from chat_inbox())='Please describe more', 'inbox shows last message');
rollback;
