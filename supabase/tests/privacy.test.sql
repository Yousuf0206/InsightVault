-- 0018_privacy: analytics opt-out and deletion of long-inactive anonymous users.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, instance_id, aud, role, email, is_anonymous, created_at, last_sign_in_at) values
  -- stale guest: 30 months, no activity since
  ('e1000000-0000-4000-8000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', null, true, now() - interval '30 months', now() - interval '30 months'),
  -- old guest, but did a session 2 months ago
  ('e1000000-0000-4000-8000-0000000000e2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', null, true, now() - interval '30 months', now() - interval '30 months'),
  -- stale guest who has a purchase record
  ('e1000000-0000-4000-8000-0000000000e3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', null, true, now() - interval '30 months', now() - interval '30 months'),
  -- stale signed-in user: never purged by this job
  ('e1000000-0000-4000-8000-0000000000e4', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'old@test.local', false, now() - interval '30 months', now() - interval '30 months');

alter table public.profiles disable trigger profiles_touch_updated_at;
update public.profiles set updated_at = now() - interval '30 months'
  where user_id in ('e1000000-0000-4000-8000-0000000000e1', 'e1000000-0000-4000-8000-0000000000e2',
                    'e1000000-0000-4000-8000-0000000000e3', 'e1000000-0000-4000-8000-0000000000e4');
alter table public.profiles enable trigger profiles_touch_updated_at;

insert into public.daily_sessions (user_id, local_date, piece_id, session_type, created_at)
select 'e1000000-0000-4000-8000-0000000000e2', current_date - 60, id, 'cards', now() - interval '2 months'
from public.content_pieces where status = 'published' order by slug limit 1;

insert into public.entitlements (user_id, is_premium) values ('e1000000-0000-4000-8000-0000000000e3', false);

-- ---------------------------------------------------------------- analytics opt-out
select col_default_is('public', 'profiles', 'analytics_opt_out', 'false', 'analytics are on by default');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"e1000000-0000-4000-8000-0000000000e4","role":"authenticated"}', true);
select is(public.set_analytics_enabled(false), false, 'a user can turn analytics off');
reset role;
select is((select analytics_opt_out from public.profiles where user_id = 'e1000000-0000-4000-8000-0000000000e4'),
  true, 'the opt-out is stored on the profile');

select is(public.analytics_opted_out(array['e1000000-0000-4000-8000-0000000000e4', 'e1000000-0000-4000-8000-0000000000e2']::uuid[]),
  array['e1000000-0000-4000-8000-0000000000e4']::uuid[], 'analytics_opted_out returns only opted-out users');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"e1000000-0000-4000-8000-0000000000e4","role":"authenticated"}', true);
select is(public.set_analytics_enabled(true), true, 'a user can turn analytics back on');
select throws_ok($$ select public.analytics_opted_out(array[]::uuid[]) $$, '42501', null,
  'apps cannot read the opt-out list');
select throws_ok($$ select public.purge_inactive_anonymous_users(24) $$, '42501', null,
  'apps cannot run the purge');
reset role;
select is((select analytics_opt_out from public.profiles where user_id = 'e1000000-0000-4000-8000-0000000000e4'),
  false, 'turning analytics on clears the opt-out');

-- ---------------------------------------------------------------- retention purge
select throws_ok($$ select public.purge_inactive_anonymous_users(6) $$, '22023', null,
  'the purge refuses windows shorter than 12 months');

select is(public.purge_inactive_anonymous_users(24), 1, 'one stale guest is purged');
select is(
  (select array_agg(id order by id) from auth.users where id::text like 'e1000000-%'),
  array['e1000000-0000-4000-8000-0000000000e2', 'e1000000-0000-4000-8000-0000000000e3',
        'e1000000-0000-4000-8000-0000000000e4']::uuid[],
  'recent guests, guests with purchases and signed-in users are kept');

select ok(exists (select 1 from cron.job where jobname = 'purge-inactive-anonymous-users'),
  'the purge is scheduled daily');

select * from finish();
rollback;
