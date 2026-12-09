# Roles, dashboards and permissions

A user can hold several roles at once (for example patient + student + doctor). `/dashboard` shows one tab per role the user has
(`/dashboard?view=admin|finance|doctor|teacher|student|patient`). All numbers come from the role-checked RPC `dashboard_stats()`.

| Role | How a user gets it | Dashboard shows | Can do | Cannot do |
|---|---|---|---|---|
| **Patient** (everyone) | on registration | drafts, cases not yet sent, unread chat, upcoming appointments; my cases; chat + appointment lists | take a case, send it to ONE chosen verified doctor (optionally with an appointment request), live chat with that doctor, edit answers until the doctor replies, upload medical files, book/cancel appointments | see any other patient's data, see doctor-only notes |
| **Student** | automatically when applying to a course | enrolled courses + progress %, payment due, assignments/exams to do, certificates, application status, notices | browse courses, fill application (personal + education + course questions), pay, track progress, learn, submit assignments, take exams | see other students' applications or education data |
| **Doctor (practitioner)** | apply, then admin verifies | new cases, cases with safety alerts (urgent first), unread chat, appointment requests; case inbox | open only cases sent to them, edit answers (audited), live chat/reply, confirm/decline/complete appointments, private notes + clinical assessment, follow-ups | see unassigned cases, see patients who did not choose them (unless admin assigns), approve themselves |
| **Teacher** | apply, then admin approves, then admin assigns courses | my courses, student count, submissions to grade, exams/assignments | add lessons/assignments/exams/announcements to assigned courses, grade, issue certificates | touch courses they are not assigned to |
| **Admin / Super admin** | seeded / super admin grants | pending payments, admissions, teacher + doctor applications, tickets, unassigned cases, users, courses, enrolments, audit log | create/edit/publish courses, build application forms, assign teachers, verify payments, approve/reject admissions and applications, assign cases, edit case question bank, view audit log (super admin: manage staff) | edit audit log |
| **Finance staff** | granted by super admin | payments to verify | verify/reject payments, refunds | anything else |
| **Support staff** | granted by super admin | tickets | answer tickets | clinical data |
| **College admin** | - | *College admissions are "Coming soon"* | - | - |

## Who sees which clinical data
* Case answers / sheet: the owning patient, the doctor the patient sent it to, admins (read only).
* Doctor private notes + assessment (`case_clinician_data`): that doctor and admins only. Never the patient.
* Chat (`case_messages`): the patient and the assigned doctor only; delivered live via Supabase Realtime (RLS applies), with a 10 s polling fallback.
* Every doctor/admin open, clinician edit, send, reply, status change and config change is written to `audit_logs`.

## Course admission flow (ACS-style)
Admin creates course (details, seats, deadline, fee, schedule, instructors, extra application questions) -> student applies
(personal + education + course questions; profile is saved for next time) -> invoice -> student pays (bKash/Nagad/...) with transaction ID ->
finance/admin verifies -> admission approved (automatically if the course is set to *auto-enrol*, otherwise by admin) -> enrolled -> classes, WhatsApp group, exams, certificate.
Free courses with auto-enrol enrol immediately. Seats and deadline are enforced in the database.
