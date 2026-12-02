---
id: 012
title: Implement Phase 6 Stash
stage: green
date: 2026-11-26
surface: agent
model: claude-opus-5-5
feature: 001-insightvault-mvp
branch: 001-insightvault-mvp
user: Yousuf
command: /sp.implement (ok then go for phase 6)
labels: ["implement","us4","stash","collections","limits","cms","card-identity"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - supabase/migrations/0011_stash.sql (write_idea_cards + save_piece/get_piece_payload with stable card ids; saved_items.piece_id; has_premium, stash_limits, toggle_save, create_collection, get_stash, get_reader_piece)
 - supabase/tests/stash.test.sql (38 pgTAP assertions)
 - packages/shared/src/db-types.ts (regenerated)
 - apps/admin/lib/content.ts; apps/mobile/src/starter-content/index.ts (optional idea-card id)
 - apps/mobile/src/features/stash/{api,store}.ts, SaveButton.tsx, LimitNotice.tsx
 - apps/mobile/src/features/stash/collections/{CollectionsManager,CollectionPicker,NameInput}.tsx
 - apps/mobile/app/(tabs)/stash.tsx; apps/mobile/app/piece/[id].tsx (save summary, limit notice, saved-summary reader)
 - apps/mobile/src/features/session/{IdeaCards,SessionFlow}.tsx (per-card Save)
 - apps/mobile/tests/stash-store.test.ts (5 tests)
 - specs/001-insightvault-mvp/tasks.md (T066–T071 done)
tests:
 - supabase test db 136/136 (stash 38 new)
 - PostgREST as two anonymous users: save, collections, RLS blocks cross-user writes and direct inserts that would bypass the limits
 - mobile jest 22/22; shared 27/27; admin 16/16; typecheck, lint and prettier clean; expo export web and android pass
 - Browser: save card and summary (instant ✓ Saved, rolled back if refused); Stash list, type filters, create/rename/delete collection, second-collection limit message, item in a collection, collection filter; 21st save refused with the limit message and nothing removed; unpublished piece shows "No longer available"; unsave from the Stash
---

## Prompt

ok then go for phase 6

## Response snapshot

Built US4 Stash:
- **Server:** `toggle_save` and `create_collection` enforce 20 saves and 1 collection for Free and unlimited for Premium. A user whose Premium has lapsed keeps everything and is only blocked from adding. Hitting a limit returns an answer, not an error, so the app shows a non-blocking message. `get_stash` returns the latest version of each item; an unpublished piece or removed card keeps its title and source and is marked not available.
- **App:** Save buttons on idea cards and summaries update instantly. The Stash tab has type and collection filters and collection management, and the limit message links to Premium.
- **CMS fix:** `save_piece` used to delete and re-insert every idea card on each edit, which would have orphaned saved cards. Cards now keep their id through edits and reorders. Change detection still ignores ids, so approvals aren't voided.

## Outcome

- ✅ Impact: US4 checkpoint met in the browser and in DB tests.
- 🧪 Tests: see above.
- 📁 Files: see above.
- 🔁 Next prompts: consider an ADR for idea-card identity. Phase 7 (US5 Progress and streaks). Phase 8 widens get_reader_piece with the Free/Premium rules.
- 🧠 Reflection: check how child rows are rewritten before pointing user data at them.

## Evaluation notes (flywheel)

- Failure modes observed: slow responses on the loaded machine made a 2.5 s UI check read stale state. Chrome tabs were replaced or stalled several times.
- Graders run and results (PASS/FAIL): all PASS.
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): Maestro flow for US4 (save 20, 21st shows the limit, saves persist after restart) once a device is available.
