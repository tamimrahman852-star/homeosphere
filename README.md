# HomeoSphere
Next.js 15 + TypeScript + Tailwind + Supabase.

## Working now
Register/login/logout (Supabase Auth), patient dashboard, DB-driven case-taking form (conditional rules, required checks, draft/resume, submit with snapshot, emergency-option warning), admin Question Builder (add/disable questions), RLS on all tables.

## Also working (migrations 0005-0007: also practitioner verification, case assignment, notes, appointments)
College directory with search, courses, notices, legal/FAQ pages, course application -> invoice -> manual payment (bKash/Nagad/bank, duplicate transaction IDs rejected) -> admin verify -> admin approve (requires verified payment) -> enrollment -> gated WhatsApp invite with access log. Admin page at /admin. Apply migrations 0001..0007.

## Also working (migration 0008)
LMS (lessons, progress, assignments, grading, auto-scored objective exams with hidden answer keys, certificates), teacher dashboard (/teacher), notifications (auto on payment/admission change), support tickets, private medical document upload (PDF/JPG/PNG, 5MB), repertory reference module with source/licence tracking (admin supplies content), analytics + audit log (/admin/analytics, assign teachers there), dark-mode toggle.

## Also working (migration 0009)
Patient profile, medical history, medications, allergies, follow-ups, printable case summary (/cases/[id]), data export/deletion requests, conditional-rule editor (/admin/rules), website settings, refund records (/admin/settings), Bengali/English nav switch, SSLCommerz checkout + server-side validated IPN (needs credentials, written but UNTESTED against the live gateway), email util (SMTP).

## Not built yet
bKash and Nagad automatic APIs (need approved merchant credentials), SMS sending, S3/CloudFront (Supabase Storage is used), full Bengali translation of every page, college-admin portal, drag-and-drop question ordering, per-feature automated tests.

Apply migrations 0001..0011 in order. This platform does not diagnose or prescribe.

## Auto deploy (push to GitHub = update everything)
- **Website:** connect the repo to Vercel once; every push to `main` redeploys.
- **Database:** `.github/workflows/supabase-migrate.yml` runs `supabase db push` whenever files in `supabase/migrations/` change. Add new changes as NEW numbered files (e.g. `0011_xxx.sql`); never edit an already-applied migration.
- GitHub repo -> Settings -> Secrets and variables -> Actions -> add: `SUPABASE_ACCESS_TOKEN` (supabase.com/dashboard/account/tokens), `SUPABASE_DB_PASSWORD` (the database password you set when creating the project), `SUPABASE_PROJECT_REF` (`ogchegmywolokresqitt`).
- If you already ran 0001..0011 by hand in the SQL editor, run the workflow once manually (Actions -> Supabase migrate -> Run workflow) with `mark_applied_up_to` = `0001 0002 0003 0004 0005 0006 0007 0008 0009 0010`. If you have not run them yet, skip this and just let the workflow apply them.
