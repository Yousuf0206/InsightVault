---
id: 008
title: Implement Phase 3 content CMS
stage: green
date: 2026-11-25
surface: agent
model: claude-opus-5-5
feature: 001-insightvault-mvp
branch: 001-insightvault-mvp
user: Yousuf
command: /sp.implement (continue with phase 3)
labels: ["implement","us3","cms","nextjs","supabase","publish-validation","review","pgtap"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - supabase/migrations/0006_publish_validation.sql (publish_errors, can_publish, status rules, edit lock, submit_review, cms_notifications, publish_due_pieces + pg_cron)
 - supabase/migrations/0007_search.sql (search vector on publish, GIN index)
 - supabase/migrations/0008_cms_editor.sql (piece_sections, get_piece_payload, save_piece, audio bucket + storage policies)
 - supabase/tests/publish_validation.test.sql (new, 44 assertions); supabase/tests/rls.test.sql (fixture publishes after adding children)
 - supabase/seed/seed.sql (local-only editor passwords + identities, admin editor)
 - packages/shared/src/constants.ts (REVIEW_CHECKLIST), packages/shared/src/db-types.ts (regenerated)
 - apps/admin: proxy.ts, lib/{auth,content}.ts, lib/supabase/{env,server,browser}.ts, components/{cms-shell,status-badge,phone-preview}.tsx, app/globals.css, app/page.tsx
 - apps/admin/app/(auth)/login/{page,login-form,actions}
 - apps/admin/app/content/{layout,page}.tsx, content/new/page.tsx, content/notifications/page.tsx
 - apps/admin/app/content/[id]/edit/{page,piece-editor,actions,metadata,audio,audio-actions}.tsx|ts, edit/components/{fields,sections}.tsx
 - apps/admin/app/content/[id]/preview/page.tsx
 - apps/admin/app/review/{layout,page}.tsx, review/[id]/{page,review-form,actions}
 - apps/admin/tests/content.test.ts; apps/admin/package.json (@supabase/ssr, supabase-js, @insightvault/shared)
 - docs/editorial-guidelines.md
 - specs/001-insightvault-mvp/tasks.md (T027–T035, T037–T039 done; T036 open; later migrations renumbered 0009–0011)
tests:
 - supabase test db: 68/68 pass (publish_validation 44, rls 24); mutation check (checklist always true) fails 5 tests as expected
 - admin vitest 16/16; shared vitest 22/22
 - pnpm format:check / lint / typecheck / test: all exit 0; next build passes
 - Browser E2E on local prod build: writer sign-in, create draft, live validation, submit for review; reviewer queue, AI-assisted checklist, approve, publish (content locked), unpublish
---

## Prompt

continue with phase 3

## Response snapshot

Built US3 (content CMS). In the database: publish validation that matches the zod schema field for field; status rules enforced by a deferred constraint trigger; a lock on published content; reviews tied to the content version, where the reviewer must differ from the author and AI-assisted pieces need extra checks; scheduled publishing via pg_cron that notifies the author on failure; search indexing on publish; and editor load/save RPCs that rewrite only the sections that changed. In Next.js 16 (Cache Components): editor sign-in and role checks; a content list with status filters; a full editor with live validation and server-side error highlighting; sub-editors, metadata and audio panels; Cards and Summary phone previews; a review queue; publish, schedule, cancel-schedule and unpublish actions; and CMS notifications. Also wrote the editorial guidelines.

## Outcome

- ✅ Impact: The US3 checkpoint works end to end in a browser, except audio upload.
- 🧪 Tests: 68 database, 38 unit, build and CI scripts all pass.
- 📁 Files: see list above.
- 🔁 Next prompts: fix local Storage and verify T036. Decide whether to enforce the constitution's 8–15 minute reading time and 2–3 sentence hook. Then Phase 4 (US1).
- 🧠 Reflection: Next 16 inlines NEXT_PUBLIC_* at build time and its prerender rejects Date.now() in Supabase session checks; `await connection()` in the server client fixed the second.

## Evaluation notes (flywheel)

- Failure modes observed: a stale server process held the port; the build had inlined a dummy key; once, a lost session made a server action hang instead of redirecting to /login (not reproduced).
- Graders run and results (PASS/FAIL): all PASS.
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): add `supabase test db` to CI; investigate the dropped session.

## Follow-up (2026-11-25): "yes get the local storage"

- Local Storage now runs: `supabase start -x imgproxy,logflare,vector,realtime,studio,edge-runtime,postgres-meta --ignore-health-check`. The container becomes healthy after a slow start; the earlier failure was the CLI health-check timeout on this machine.
- T036 verified and marked done:
  - Storage API: a writer can upload, read and delete. An anonymous app user's upload is rejected by RLS; app users and unauthenticated requests can't read.
  - Browser: draft → upload WAV → duration detected (0:02) → audio_assets row → remove deletes both the row and the file.
- Fixed: the login page swapped its form when the streamed notice arrived, which wiped anything typed during load. Now only the notice streams.
- Fixed: the audio file picker is cleared after an upload.
- Correction: the earlier "action hang / dropped session" was slowness, not a hang. Actions take about 5–15 s on this machine (Storage about 2.6 s, server action plus refresh about 2.4 s, slower on cold start).
- Checks: CI scripts exit 0; supabase test db 68/68.
