# Case-taking engine

**Source of truth:** table `case_configs` (active row). It was seeded from the uploaded V4 JSON
(`src/config/case-taking.default.json`, also used for "Restore default"). No question text is hardcoded in components.

| Piece | File |
|---|---|
| Engine (flow, branching, alerts, validation, sheet) | `src/lib/caseEngine.ts` |
| Patient UI (one question per screen, autosave) | `src/components/CaseEngine.tsx`, `/cases/new` |
| Encrypted offline draft | `src/lib/localDraft.ts` |
| Autosave / upload / file APIs | `src/app/api/cases/[id]/*` |
| Submit, send-to-doctor, reply, notes | `src/app/cases/actions.ts` |
| Case sheet + doctor dashboard | `/cases/[id]` |
| Admin question bank | `/admin/questions/bank` |
| Schema, RLS, RPCs | `supabase/migrations/0015_case_engine.sql` |

Flow order, category→module mapping, UI text and body-location list live in the `engine` block of the JSON (editable in the admin "Advanced rules").
Tests: `npm run test:engine`, `npm run test:ui`, and `scripts/db-tests/*.sql` (run against a Postgres with the stub).
