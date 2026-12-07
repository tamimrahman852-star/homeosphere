# HomeoSphere
Next.js 15 + TypeScript + Tailwind + Supabase.

## Working now
Register/login/logout (Supabase Auth), patient dashboard, DB-driven case-taking form (conditional rules, required checks, draft/resume, submit with snapshot, emergency-option warning), admin Question Builder (add/disable questions), RLS on all tables.

## Also working (migrations 0005-0007: also practitioner verification, case assignment, notes, appointments)
College directory with search, courses, notices, legal/FAQ pages, course application -> invoice -> manual payment (bKash/Nagad/bank, duplicate transaction IDs rejected) -> admin verify -> admin approve (requires verified payment) -> enrollment -> gated WhatsApp invite with access log. Admin page at /admin. Apply migrations 0001..0007.

## Not built yet
Practitioner review, appointments, uploads, repertory module, LMS/exams/certificates, automatic payment gateways, notifications, analytics/audit logs, rule editor UI, dark-mode toggle, Bengali/English UI switch.

## Setup
1. Create a Supabase project. Run `supabase/migrations/0001..0004` in order in the SQL editor.
2. Copy `.env.example` to `.env.local` and fill the Supabase values.
3. `npm install && npm run dev`
4. Register, then make yourself admin (SQL editor):
   `insert into user_roles (user_id, role_id) select id, (select id from roles where code='super_admin') from profiles where id = (select id from auth.users where email='YOUR_EMAIL');`

This platform does not diagnose or prescribe.
