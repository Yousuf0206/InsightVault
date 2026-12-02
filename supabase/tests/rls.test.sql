-- T018: RLS tests. Run with `supabase test db` (pgTAP).
-- Users see only their own rows; only published content is public; entitlements are
-- service-only for writes; push_devices own rows only; rule-bound writes go through RPCs.
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

-- ---------------------------------------------------------------------------
-- Fixtures (as the postgres superuser, which bypasses RLS)
-- ---------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email) values
  ('11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.local'),
  ('22222222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@test.local'),
  ('33333333-3333-4333-8333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'editor@test.local');

insert into public.editors (user_id, role) values ('33333333-3333-4333-8333-333333333333', 'writer');

insert into public.content_pieces (id, slug, title, status) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'rls-published', 'Published', 'draft'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'rls-draft', 'Draft', 'draft');

insert into public.key_insights (piece_id, position, heading, body) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 1, 'Visible', 'Body'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 1, 'Hidden', 'Body');

-- Published content is locked (0006), so publish after adding children. The publish rules are a
-- deferred constraint trigger that never fires here because the test rolls back; this fixture
-- only exercises visibility, not publish validation (see publish_validation.test.sql).
update public.content_pieces set status = 'published' where id = 'aaaaaaaa-0000-4000-8000-000000000001';

insert into public.daily_sessions (user_id, local_date, piece_id, session_type) values
  ('11111111-1111-4111-8111-111111111111', '2026-11-20', 'aaaaaaaa-0000-4000-8000-000000000001', 'cards'),
  ('22222222-2222-4222-8222-222222222222', '2026-11-20', 'aaaaaaaa-0000-4000-8000-000000000001', 'cards');

insert into public.entitlements (user_id, is_premium) values
  ('11111111-1111-4111-8111-111111111111', false),
  ('22222222-2222-4222-8222-222222222222', true);

insert into public.push_devices (user_id, platform, expo_push_token) values
  ('11111111-1111-4111-8111-111111111111', 'ios', 'ExponentPushToken[a]'),
  ('22222222-2222-4222-8222-222222222222', 'android', 'ExponentPushToken[b]');

-- ---------------------------------------------------------------------------
-- anon (no session): only published content
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select results_eq(
  $$select slug from public.content_pieces where slug like 'rls-%'$$,
  $$values ('rls-published')$$,
  'anon sees published pieces only');
select results_eq(
  $$select heading from public.key_insights where piece_id in
      ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002')$$,
  $$values ('Visible')$$,
  'anon sees child rows of published pieces only');
select is((select count(*)::int from public.goals), 8, 'anon can read goals');
select is_empty($$select * from public.profiles$$, 'anon sees no profiles');

-- ---------------------------------------------------------------------------
-- User A
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select results_eq($$select user_id from public.profiles$$,
  $$values ('11111111-1111-4111-8111-111111111111'::uuid)$$, 'A sees only own profile');
select is((select count(*)::int from public.daily_sessions), 1, 'A sees only own daily session');
select is((select count(*)::int from public.entitlements), 1, 'A sees only own entitlement');
select results_eq($$select expo_push_token from public.push_devices$$,
  $$values ('ExponentPushToken[a]')$$, 'A sees only own push devices');
select is_empty($$select * from public.content_pieces where slug = 'rls-draft'$$,
  'non-editor cannot see draft content');

-- Writes to other users' rows
update public.profiles set timezone = 'Europe/Paris'
  where user_id = '22222222-2222-4222-8222-222222222222';
update public.push_devices set disabled_at = now()
  where user_id = '22222222-2222-4222-8222-222222222222';
delete from public.push_devices where user_id = '22222222-2222-4222-8222-222222222222';

select throws_ok(
  $$insert into public.push_devices (user_id, platform, expo_push_token)
    values ('22222222-2222-4222-8222-222222222222', 'ios', 'ExponentPushToken[evil]')$$,
  '42501', null, 'A cannot register a device for B');
select throws_ok(
  $$insert into public.profile_goals (user_id, goal_id) values ('22222222-2222-4222-8222-222222222222', 1)$$,
  '42501', null, 'A cannot add goals for B');
select lives_ok(
  $$insert into public.profile_goals (user_id, goal_id) values ('11111111-1111-4111-8111-111111111111', 1)$$,
  'A can add own goals');
select lives_ok(
  $$insert into public.push_devices (user_id, platform, expo_push_token)
    values ('11111111-1111-4111-8111-111111111111', 'android', 'ExponentPushToken[a2]')$$,
  'A can register own device');

-- Entitlements are service-only for writes
select throws_ok(
  $$insert into public.entitlements (user_id, is_premium) values ('11111111-1111-4111-8111-111111111111', true)
    on conflict (user_id) do update set is_premium = true$$,
  '42501', null, 'A cannot write own entitlement');
update public.entitlements set is_premium = true where user_id = '11111111-1111-4111-8111-111111111111';

-- Rule-bound tables: no direct client writes
select throws_ok(
  $$insert into public.daily_sessions (user_id, local_date, piece_id, session_type)
    values ('11111111-1111-4111-8111-111111111111', '2026-11-21', 'aaaaaaaa-0000-4000-8000-000000000001', 'cards')$$,
  '42501', null, 'A cannot insert daily sessions directly');
select throws_ok(
  $$insert into public.saved_items (user_id, item_type, item_id)
    values ('11111111-1111-4111-8111-111111111111', 'piece', 'aaaaaaaa-0000-4000-8000-000000000001')$$,
  '42501', null, 'A cannot bypass toggle_save');
select throws_ok(
  $$insert into public.streaks (user_id, current) values ('11111111-1111-4111-8111-111111111111', 100)$$,
  '42501', null, 'A cannot write own streak');
select throws_ok(
  $$insert into public.content_pieces (slug, title) values ('rls-hack', 'Hack')$$,
  '42501', null, 'non-editor cannot create content');

-- ---------------------------------------------------------------------------
-- Editor
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);

select isnt_empty($$select * from public.content_pieces where slug = 'rls-draft'$$,
  'editor sees draft content');
select throws_ok(
  $$insert into public.content_reviews (piece_id, reviewer_id, piece_updated_at, approved_at)
    values ('aaaaaaaa-0000-4000-8000-000000000002', '33333333-3333-4333-8333-333333333333', now(), now())$$,
  '42501', null, 'a writer cannot create reviews');
select is_empty($$select * from public.daily_sessions$$, 'editor role does not expose user activity');

-- ---------------------------------------------------------------------------
-- Verify nothing leaked across users (as superuser)
-- ---------------------------------------------------------------------------
reset role;

select is(
  (select timezone from public.profiles where user_id = '22222222-2222-4222-8222-222222222222'),
  'UTC', 'A could not change B''s profile');
select is(
  (select count(*)::int from public.push_devices
    where user_id = '22222222-2222-4222-8222-222222222222' and disabled_at is null),
  1, 'A could not disable or delete B''s device');
select is(
  (select is_premium from public.entitlements where user_id = '11111111-1111-4111-8111-111111111111'),
  false, 'A could not upgrade own entitlement');

select * from finish();
rollback;
