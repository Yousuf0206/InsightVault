-- T106–T108: push devices, reminder settings, candidates and the 2/day cap in SQL (0017).
-- The send/skip decisions are tested in supabase/functions/send-notifications/test.ts.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, instance_id, aud, role, email, is_anonymous) values
  ('f1000000-0000-4000-8000-0000000000f1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', null, true),
  ('f1000000-0000-4000-8000-0000000000f2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@test.local', false);
update public.profiles set daily_minutes = 5, format = 'read', timezone = 'Asia/Karachi',
  first_session_completed_at = '2026-11-20 14:47:00+00'  -- 19:47 in Karachi
  where user_id = 'f1000000-0000-4000-8000-0000000000f1';
update public.profiles set daily_minutes = 5, format = 'read', timezone = 'UTC'
  where user_id = 'f1000000-0000-4000-8000-0000000000f2';

create function pg_temp.as_user(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
$$;

-- Devices ------------------------------------------------------------------------------------
select pg_temp.as_user('f1000000-0000-4000-8000-0000000000f1');
set local role authenticated;
select isnt(public.register_push_device('ExponentPushToken[dev-A]', 'ios'), null, 'device registered');
select public.register_push_device('ExponentPushToken[dev-B]', 'android');
select throws_ok($$select public.register_push_device('not-a-token', 'ios')$$, '22023', null,
  'invalid tokens are rejected');
select throws_ok($$select public.register_push_device('ExponentPushToken[x]', 'web')$$, '22023', null,
  'unknown platforms are rejected');
select is((select count(*)::int from public.push_devices), 2, 'user sees their two devices');

-- Same physical device, now signed in as another user: the token moves (one row per device).
select pg_temp.as_user('f1000000-0000-4000-8000-0000000000f2');
select public.register_push_device('ExponentPushToken[dev-B]', 'android');
reset role;
select is((select user_id::text from public.push_devices where expo_push_token = 'ExponentPushToken[dev-B]'),
  'f1000000-0000-4000-8000-0000000000f2', 'token moves to the user now signed in on that device');
select is((select count(*)::int from public.push_devices where expo_push_token = 'ExponentPushToken[dev-B]'),
  1, 'still one row per token');

select is(public.disable_push_tokens(array['ExponentPushToken[dev-B]']), 1, 'invalid token disabled');
select pg_temp.as_user('f1000000-0000-4000-8000-0000000000f2');
set local role authenticated;
select public.register_push_device('ExponentPushToken[dev-B]', 'android');
reset role;
select ok((select disabled_at is null from public.push_devices where expo_push_token = 'ExponentPushToken[dev-B]'),
  're-registering re-enables the token');

-- Settings -----------------------------------------------------------------------------------
select pg_temp.as_user('f1000000-0000-4000-8000-0000000000f1');
set local role authenticated;
select is(public.get_notification_settings()->>'reminder_time', '19:30',
  'default reminder time suggested from the first session (on the half hour)');
select is((public.set_notification_settings(false, null, '08:15'))->>'reminder_time', '08:15', 'time saved');
select is((public.get_notification_settings()->>'daily_enabled')::boolean, false, 'daily turned off');
select is((public.get_notification_settings()->>'streak_enabled')::boolean, true, 'streak left on');
-- Checked via privileges: on the local Supabase Postgres image (17.6.1.106) any "permission
-- denied for function" error as `authenticated` crashes the backend (also for 0011's has_premium).
select ok(not has_function_privilege('authenticated', 'public.notification_candidates(timestamptz)', 'execute')
      and not has_function_privilege('authenticated', 'public.log_notification(uuid, text, date, text, uuid[])', 'execute')
      and not has_function_privilege('anon', 'public.register_push_device(text, text)', 'execute'),
  'candidates and logging are service-only; device registration needs sign-in');
select public.set_notification_settings(true, true, '20:00');
reset role;

-- Candidates ---------------------------------------------------------------------------------
-- f1: 3-day streak counted yesterday, no session today, yearly trial ending in 30h.
insert into public.streaks (user_id, current, longest, last_counted_local_date, freezes_available)
values ('f1000000-0000-4000-8000-0000000000f1', 3, 3, (now() at time zone 'Asia/Karachi')::date - 1, 1)
on conflict (user_id) do update set current = 3, last_counted_local_date = excluded.last_counted_local_date,
  freezes_available = 1;
insert into public.entitlements (user_id, is_premium, plan, trial_ends_at, expires_at, auto_renew)
values ('f1000000-0000-4000-8000-0000000000f1', true, 'yearly', now() + interval '30 hours',
        now() + interval '30 hours', true);

create temporary table t_c as
  select c from jsonb_array_elements(public.notification_candidates(now())) c
  where c->>'user_id' = 'f1000000-0000-4000-8000-0000000000f1';
select is((select c->>'reminder_time' from t_c), '20:00', 'candidate has the reminder time');
select ok((select (c->>'streak_at_risk')::boolean and not (c->>'session_done_today')::boolean from t_c),
  'streak at risk, session not done');
select ok((select c->>'trial_ends_at' is not null from t_c), 'active renewing trial is included');
select is((select jsonb_array_length(c->'devices') from t_c), 1, 'only active devices of this user');

update public.entitlements set auto_renew = false where user_id = 'f1000000-0000-4000-8000-0000000000f1';
select ok((select c->>'trial_ends_at' is null from jsonb_array_elements(public.notification_candidates(now())) c
           where c->>'user_id' = 'f1000000-0000-4000-8000-0000000000f1'),
  'no trial reminder once the trial is cancelled (no charge coming)');

-- Cap and dedupe -----------------------------------------------------------------------------
select ok(public.log_notification('f1000000-0000-4000-8000-0000000000f1', 'trial_ending', current_date, 'trial_24h:x', '{}')
      and not public.log_notification('f1000000-0000-4000-8000-0000000000f1', 'trial_ending', current_date, 'trial_24h:x', '{}'),
  'the same key is logged once');
select ok(public.log_notification('f1000000-0000-4000-8000-0000000000f1', 'streak_at_risk', current_date, 'streak:d', '{}')
      and not public.log_notification('f1000000-0000-4000-8000-0000000000f1', 'daily', current_date, 'daily:d', '{}'),
  'a third notification on the same local date is refused (cap 2)');

select * from finish();
rollback;
