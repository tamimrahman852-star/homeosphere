# HomeoSphere
Next.js 15 + TypeScript + Tailwind + Supabase.

## Working now
Register/login/logout (Supabase Auth), patient dashboard, DB-driven case-taking form (conditional rules, required checks, draft/resume, submit with snapshot, emergency-option warning), admin Question Builder (add/disable questions), RLS on all tables.

## Also working (migrations 0005-0007: also practitioner verification, case assignment, notes, appointments)
College directory with search, courses, notices, legal/FAQ pages, course application -> invoice -> manual payment (bKash/Nagad/bank, duplicate transaction IDs rejected) -> admin verify -> admin approve (requires verified payment) -> enrollment -> gated WhatsApp invite with access log. Admin page at /admin. Apply migrations 0001..0007.

## Also working (migration 0008)
LMS (lessons, progress, assignments, grading, auto-scored objective exams with hidden answer keys, certificates), teacher dashboard (/teacher), notifications (auto on payment/admission change), support tickets, private medical document upload (PDF/JPG/PNG, 5MB), repertory reference module with source/licence tracking (admin supplies content), analytics + audit log (/admin/analytics, assign teachers there), dark-mode toggle.

## Not built yet
Automatic payment gateways (bKash/Nagad/SSLCommerz need merchant credentials), email/SMS sending, S3/CloudFront (Supabase Storage is used instead), Bengali/English UI switch, patient profile/history/medication tables, follow-ups, case print view, question-rule editor UI, refunds, per-college admin portal, website content CMS.

Apply migrations 0001..0008 in order. This platform does not diagnose or prescribe.
