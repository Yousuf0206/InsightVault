-- T072: streak logic (FR-023..FR-027, US5). compute_streak is exercised with fixed dates; the
-- complete_session / get_progress / rollover tests run against the real clock.
begin;
create extension if not exists pgtap with schema extensions;
select plan(40);

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, is_anonymous)
select ('e0000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true
from generate_series(1, 12) i;
update public.profiles set daily_minutes = 5, format = 'read', timezone = 'UTC'
where user_id::text like 'e0000000-%';

create function public.t_u(n int) returns uuid language sql as $$
  select ('e0000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid;
$$;
-- A completed session counted for p_day (one per local_date; offset avoids clashes).
create function public.t_day(p_user uuid, p_day date, p_counts boolean default true,
                             p_session_date date default null) returns void language sql as $$
  insert into public.daily_sessions (user_id, local_date, piece_id, session_type, completed_at,
                                     counts_for_streak, counted_local_date, minutes_credited)
  values (p_user, coalesce(p_session_date, p_day),
          (select id from public.content_pieces where status = 'published' order by slug limit 1),
          'cards', p_day::timestamptz + interval '12 hours', p_counts, p_day, 5);
$$;
create function public.t_days(p_user uuid, p_from date, p_to date) returns void language sql as $$
  select public.t_day(p_user, d::date) from generate_series(p_from, p_to, interval '1 day') d;
$$;
create function public.t_cur(p_user uuid, p_today date) returns int language sql as $$
  select current_streak from public.compute_streak(p_user, p_today);
$$;
create function public.t_fz(p_user uuid, p_today date) returns int language sql as $$
  select freezes from public.compute_streak(p_user, p_today);
$$;
create function public.t_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

-- ---------------------------------------------------------------------------
-- Counting (FR-024)
-- ---------------------------------------------------------------------------
select is(public.t_cur(public.t_u(1), '2026-03-20'), 0, 'no completions: streak 0');

select public.t_day(public.t_u(1), '2026-03-20');
select public.t_day(public.t_u(1), '2026-03-20', true, '2026-03-19');
select is(public.t_cur(public.t_u(1), '2026-03-20'), 1, 'two completions on the same day count once');

select public.t_days(public.t_u(2), '2026-03-17', '2026-03-19');
select is(public.t_cur(public.t_u(2), '2026-03-19'), 3, 'three consecutive days: streak 3');
select is(public.t_cur(public.t_u(2), '2026-03-20'), 3, 'today not done yet does not break the streak');
select is((select longest_streak from public.compute_streak(public.t_u(2), '2026-03-20')), 3, 'longest streak 3');

-- Local midnight: a session counted for the day it was completed, not the day it was created
select public.t_day(public.t_u(3), '2026-03-19', true, '2026-03-18');
select is((select last_counted from public.compute_streak(public.t_u(3), '2026-03-19')), '2026-03-19'::date,
  'a session finished after local midnight counts for the day it was completed');

-- ---------------------------------------------------------------------------
-- Freezes (FR-025)
-- ---------------------------------------------------------------------------
select public.t_days(public.t_u(4), '2026-03-01', '2026-03-06');
select is(public.t_fz(public.t_u(4), '2026-03-06'), 0, '6 days: no freeze yet');
select public.t_day(public.t_u(4), '2026-03-07');
select is(public.t_fz(public.t_u(4), '2026-03-07'), 1, '7 consecutive days earn a freeze');
select public.t_days(public.t_u(4), '2026-03-08', '2026-03-14');
select is(public.t_fz(public.t_u(4), '2026-03-14'), 2, '14 days: 2 freezes');
select public.t_days(public.t_u(4), '2026-03-15', '2026-03-21');
select is(public.t_fz(public.t_u(4), '2026-03-21'), 2, '21 days: still 2 (the cap)');

-- Missed day with a freeze
select public.t_days(public.t_u(5), '2026-03-01', '2026-03-07');
select public.t_day(public.t_u(5), '2026-03-09');
select is(public.t_cur(public.t_u(5), '2026-03-09'), 8, 'a missed day uses the freeze and the streak continues');
select is(public.t_fz(public.t_u(5), '2026-03-09'), 0, '... using it up');
select is((select freeze_days from public.compute_streak(public.t_u(5), '2026-03-09')), '{2026-03-08}'::date[],
  '... on the missed day');
select is(public.t_cur(public.t_u(5), '2026-03-11'), 0, 'with no freeze left, the next missed day resets the streak');
select is((select longest_streak from public.compute_streak(public.t_u(5), '2026-03-11')), 8, '... longest is kept');

-- Missed day without a freeze
select public.t_days(public.t_u(6), '2026-03-01', '2026-03-03');
select is(public.t_cur(public.t_u(6), '2026-03-05'), 0, 'a missed day with no freeze resets to 0');
select public.t_days(public.t_u(6), '2026-03-05', '2026-03-06');
select is(public.t_cur(public.t_u(6), '2026-03-06'), 2, '... and the streak restarts');

-- Two missed days with one freeze
select public.t_days(public.t_u(7), '2026-03-01', '2026-03-07');
select is(public.t_cur(public.t_u(7), '2026-03-10'), 0, 'two missed days with one freeze reset the streak');

-- ---------------------------------------------------------------------------
-- Time zones (US5 scenario 6)
-- ---------------------------------------------------------------------------
select public.t_days(public.t_u(8), '2026-03-01', '2026-03-02');
insert into public.streak_excused_days (user_id, local_date) values (public.t_u(8), '2026-03-03');
select public.t_day(public.t_u(8), '2026-03-04');
select is(public.t_cur(public.t_u(8), '2026-03-04'), 3, 'a day skipped by a time-zone change neither breaks nor counts');

-- Moving east: the trigger excuses the local days the jump skips
update public.profiles set timezone = 'Etc/GMT+12' where user_id = public.t_u(9);
update public.profiles set timezone = 'Pacific/Kiritimati' where user_id = public.t_u(9);
select is((select count(*)::int from public.streak_excused_days where user_id = public.t_u(9)),
  (now() at time zone 'Pacific/Kiritimati')::date - (now() at time zone 'Etc/GMT+12')::date,
  'moving east excuses every local day the change skips');
update public.profiles set timezone = 'Etc/GMT+12' where user_id = public.t_u(9);
select is((select count(*)::int from public.streak_excused_days where user_id = public.t_u(9)),
  (now() at time zone 'Pacific/Kiritimati')::date - (now() at time zone 'Etc/GMT+12')::date,
  'moving west excuses nothing new');

-- Moving west: a day counted "tomorrow" in the new zone still counts
select public.t_days(public.t_u(10), '2026-03-01', '2026-03-02');
select is(public.t_cur(public.t_u(10), '2026-03-01'), 2, 'a counted day ahead of the new local date still counts');

-- ---------------------------------------------------------------------------
-- complete_session: counted date, device clock, 72 hours (FR-026, T076)
-- ---------------------------------------------------------------------------
select public.t_as(public.t_u(11));
insert into public.daily_sessions (id, user_id, local_date, piece_id, session_type, created_at, started_at) values
  ('e1000000-0000-4000-8000-000000000001', public.t_u(11), (now() at time zone 'UTC')::date,
   (select id from public.content_pieces where status = 'published' order by slug limit 1), 'cards', now(), now()),
  ('e1000000-0000-4000-8000-000000000002', public.t_u(11), (now() at time zone 'UTC')::date - 1,
   (select id from public.content_pieces where status = 'published' order by slug offset 1 limit 1), 'cards',
   now() - interval '30 hours', now() - interval '30 hours'),
  ('e1000000-0000-4000-8000-000000000003', public.t_u(11), (now() at time zone 'UTC')::date - 4,
   (select id from public.content_pieces where status = 'published' order by slug offset 2 limit 1), 'cards',
   now() - interval '100 hours', now() - interval '100 hours'),
  ('e1000000-0000-4000-8000-000000000004', public.t_u(11), (now() at time zone 'UTC')::date - 6,
   (select id from public.content_pieces where status = 'published' order by slug offset 3 limit 1), 'cards',
   now() - interval '150 hours', now() - interval '150 hours');

select is((public.complete_session('e1000000-0000-4000-8000-000000000001')->>'streak')::int, 1,
  'an online completion counts today');
select is((select counted_local_date from public.daily_sessions where id = 'e1000000-0000-4000-8000-000000000001'),
  (now() at time zone 'UTC')::date, '... for the local date from the stored time zone');

select is((public.complete_session('e1000000-0000-4000-8000-000000000002', now() - interval '29 hours')->>'streak')::int, 2,
  'an offline completion for yesterday synced within 72h counts, even after today was completed');

select is(public.complete_session('e1000000-0000-4000-8000-000000000003', now() - interval '80 hours')->>'counts_for_streak',
  'false', 'an offline completion synced after 80h does not count for the streak');
select is((public.get_progress()->>'current_streak')::int, 2, '... and the streak is unchanged');

update public.daily_sessions set started_at = now() - interval '1 hour', created_at = now() - interval '1 hour'
where id = 'e1000000-0000-4000-8000-000000000004';
select is(public.complete_session('e1000000-0000-4000-8000-000000000004', now() + interval '2 days')->>'counts_for_streak',
  'false', 'a device clock set into the future is ignored for the streak');

-- ---------------------------------------------------------------------------
-- get_progress (T074)
-- ---------------------------------------------------------------------------
select is((public.get_progress()->>'sessions')::int, 4, 'progress: sessions include totals-only completions');
select is((public.get_progress()->>'minutes')::int, 20, 'progress: minutes are credited by session type (FR-027)');
select is((public.get_progress()->>'insights')::int, 4, 'progress: insights collected');
select is((public.get_progress()->>'today_completed')::boolean, true, 'progress: today is completed');
select is((public.get_progress()->>'max_freezes')::int, 2, 'progress: freeze cap');

-- ---------------------------------------------------------------------------
-- Rollover (T073)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', null, true);
select public.t_days(public.t_u(12), (now() at time zone 'UTC')::date - 9, (now() at time zone 'UTC')::date - 3);
select public.refresh_streak(public.t_u(12));
update public.streaks set current = 7, freezes_available = 1, last_counted_local_date = (now() at time zone 'UTC')::date - 3
where user_id = public.t_u(12);
select ok(public.run_streak_rollover() >= 1, 'the rollover checks users who may have missed a day');
select is((select current from public.streaks where user_id = public.t_u(12)), 0,
  'two missed days with one freeze: the rollover resets the streak');
select is((select local_date from public.streak_freeze_log where user_id = public.t_u(12)),
  (now() at time zone 'UTC')::date - 2, '... after the freeze covered the first missed day (logged)');
select public.t_day(public.t_u(12), (now() at time zone 'UTC')::date - 2);
select public.refresh_streak(public.t_u(12));
select is((select local_date from public.streak_freeze_log where user_id = public.t_u(12)),
  (now() at time zone 'UTC')::date - 1, 'with only yesterday missed, the freeze is used and logged');
select public.run_streak_rollover();
select is((select count(*)::int from public.streak_freeze_log where user_id = public.t_u(12)), 1,
  'running the rollover again does not log the freeze twice');
select is(jsonb_array_length(public.pending_freeze_events()), 1, 'the event is pending for PostHog');
select is(public.ack_freeze_events(public.pending_freeze_events()), 1, '... and acknowledged once sent');

select * from finish();
rollback;
