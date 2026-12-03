---
id: 006
title: Fix cloud table grants
stage: general
date: 2026-12-04
surface: agent
model: claude-opus-5-5
feature: none
branch: 001-insightvault-mvp
user: Yousuf
command: none
labels: ["supabase", "grants", "rls", "today-session", "debug"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - supabase/migrations/0019_table_grants.sql
tests:
 - supabase db push --linked --dry-run (only 0019 pending)
---

## Prompt

supabase db query --linked

## Response snapshot

Read-only queries on the linked cloud project: the phone's anonymous profile has
daily_minutes/format null and no goals, so today-session raises 55000 -> 409. Root cause:
anon/authenticated/service_role have no SELECT/INSERT/UPDATE/DELETE grants on any public
table (only postgres), since hosted projects no longer auto-grant; local Supabase does.
Added 0019_table_grants.sql mirroring the RLS policies (plus service_role full access).
Dry run confirmed only 0019 pending; the real push was blocked by permission mode, so the
user was asked to run it.

## Outcome

- Impact: Fixes onboarding sync, Today, CMS writes and service-role jobs on cloud.
- Tests: dry-run push only; real push pending user.
- Files: supabase/migrations/0019_table_grants.sql
- Next prompts: push migration; reopen app; verify Today loads.
- Reflection: local Supabase hid a hosted-only default; verify grants on any new cloud project.
