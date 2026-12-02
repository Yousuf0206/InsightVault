-- T053: recommendation ordering (FR-007, FR-008, T062) and session sizing (FR-006), plus
-- get_today_session / complete_session behaviour (FR-011, FR-024, FR-026, FR-027).
--
-- Ordering implemented by recommend_piece():
--   1. unseen pieces tagged with one of the user's goals, ranked:
--      primary-goal match > size-eligible (10-min users: est_minutes ≤ 10) >
--      difficulty closest to the user's level > newest
--   2. otherwise unseen pieces from other goals, closest first (shared topics with what the user
--      completed), fallback_reason 'no_goal_match'
--   3. otherwise the least recently completed goal-matched piece, fallback_reason 'repeat'
--   Difficulty level from completed sessions: < 5 beginner, < 15 intermediate, else advanced.
begin;
create extension if not exists pgtap with schema extensions;
set constraints all immediate;
select plan(30);

-- ---------------------------------------------------------------------------
-- Fixtures: an isolated library (hide the seed) and one app user
-- ---------------------------------------------------------------------------
update public.content_pieces set status = 'unpublished' where status = 'published';

insert into auth.users (id, instance_id, aud, role, email, is_anonymous) values
  ('c0000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', null, true);
update public.profiles set daily_minutes = 10, format = 'read', timezone = 'Asia/Karachi'
  where user_id = 'c0000000-0000-4000-8000-000000000001';
insert into public.profile_goals (user_id, goal_id) values
  ('c0000000-0000-4000-8000-000000000001', 1),  -- productivity
  ('c0000000-0000-4000-8000-000000000001', 7);  -- mental-clarity

-- Published fixtures bypass the publish rules (deferred constraint trigger never fires: rollback).
set constraints content_pieces_status_rules deferred;
create function public.t_rec_piece(p_slug text, p_goal smallint, p_primary boolean, p_est int,
  p_difficulty text, p_published timestamptz, p_topics text[] default '{}') returns uuid
language plpgsql as $$
declare pid uuid;
begin
  insert into public.content_pieces (slug, title, est_minutes, difficulty, status, published_at)
  values (p_slug, p_slug, p_est, p_difficulty, 'draft', p_published) returning id into pid;
  insert into public.piece_goals (piece_id, goal_id, is_primary) values (pid, p_goal, p_primary);
  if not p_primary then
    insert into public.piece_goals (piece_id, goal_id, is_primary) values (pid, 8, true); -- creativity
  end if;
  insert into public.piece_topics (piece_id, topic) select pid, unnest(p_topics);
  update public.content_pieces set status = 'published', published_at = p_published where id = pid;
  return pid;
end;
$$;

create function public.t_top(p_user uuid) returns text language sql as $$
  select p.slug from public.recommend_piece(p_user) r join public.content_pieces p on p.id = r.piece_id;
$$;
create function public.t_reason(p_user uuid) returns text language sql as $$
  select coalesce(fallback_reason, '-') from public.recommend_piece(p_user);
$$;
create function public.t_type(p_user uuid) returns text language sql as $$
  select session_type from public.recommend_piece(p_user);
$$;
create function public.t_complete(p_user uuid, p_slug text) returns void language sql as $$
  insert into public.piece_views (user_id, piece_id, first_seen_at, completed_at)
  select p_user, id, now(), now() from public.content_pieces where slug = p_slug
  on conflict (user_id, piece_id) do update set completed_at = now();
$$;

-- Library
select public.t_rec_piece('prod-long-new', 1::smallint, true, 14, 'beginner', now() - interval '1 day');
select public.t_rec_piece('prod-short-old', 1::smallint, true, 8, 'beginner', now() - interval '30 days', '{focus}');
select public.t_rec_piece('prod-short-adv', 1::smallint, true, 8, 'advanced', now() - interval '1 hour');
select public.t_rec_piece('clarity-secondary', 7::smallint, false, 6, 'beginner', now());
select public.t_rec_piece('other-shared', 4::smallint, true, 6, 'beginner', now() - interval '5 days', '{focus}');
select public.t_rec_piece('other-new', 5::smallint, true, 6, 'beginner', now());

-- ---------------------------------------------------------------------------
-- Ranking (FR-007)
-- ---------------------------------------------------------------------------
select is(public.t_top('c0000000-0000-4000-8000-000000000001'), 'prod-short-old',
  '10-min user: primary goal match, size-eligible, beginner difficulty beats newer/advanced/long');
select is(public.t_type('c0000000-0000-4000-8000-000000000001'), 'summary',
  'a 10-min user gets a Summary session for a piece of 10 minutes or less');
select is(public.t_reason('c0000000-0000-4000-8000-000000000001'), '-', 'no fallback reason when a matched piece fits');

select public.t_complete('c0000000-0000-4000-8000-000000000001', 'prod-short-old');
select is(public.t_top('c0000000-0000-4000-8000-000000000001'), 'prod-short-adv',
  'a completed piece is not repeated (FR-008); next is the other size-eligible primary match');

select public.t_complete('c0000000-0000-4000-8000-000000000001', 'prod-short-adv');
select is(public.t_top('c0000000-0000-4000-8000-000000000001'), 'prod-long-new',
  'primary goal match outranks a secondary-goal match even when it is too long');
select is(public.t_type('c0000000-0000-4000-8000-000000000001'), 'cards',
  'a too-long piece for a 10-min user becomes a Cards session');
select is(public.t_reason('c0000000-0000-4000-8000-000000000001'), 'no_short_summary',
  '... with an honest reason');

select public.t_complete('c0000000-0000-4000-8000-000000000001', 'prod-long-new');
select is(public.t_top('c0000000-0000-4000-8000-000000000001'), 'clarity-secondary',
  'a secondary-goal match comes before other goals');

-- Session sizing for 5 and 15 minutes (FR-006)
update public.profiles set daily_minutes = 5 where user_id = 'c0000000-0000-4000-8000-000000000001';
select is(public.t_type('c0000000-0000-4000-8000-000000000001'), 'cards', '5-min users always get Cards');
update public.profiles set daily_minutes = 15 where user_id = 'c0000000-0000-4000-8000-000000000001';
select is(public.t_type('c0000000-0000-4000-8000-000000000001'), 'summary', '15-min users always get Summary');
update public.profiles set daily_minutes = 10 where user_id = 'c0000000-0000-4000-8000-000000000001';

-- Fallback to other goals (T062), closest first
select public.t_complete('c0000000-0000-4000-8000-000000000001', 'clarity-secondary');
select is(public.t_top('c0000000-0000-4000-8000-000000000001'), 'other-shared',
  'with no unseen goal-matched piece, the closest other piece (shared topic) is chosen');
select is(public.t_reason('c0000000-0000-4000-8000-000000000001'), 'no_goal_match', '... flagged as a goal fallback');

-- Repeats only when everything has been seen (FR-008)
select public.t_complete('c0000000-0000-4000-8000-000000000001', 'other-shared');
select public.t_complete('c0000000-0000-4000-8000-000000000001', 'other-new');
update public.piece_views set completed_at = now() - interval '20 days'
  where piece_id = (select id from public.content_pieces where slug = 'prod-short-adv');
select is(public.t_top('c0000000-0000-4000-8000-000000000001'), 'prod-short-adv',
  'when everything was seen, the least recently completed goal-matched piece repeats');
select is(public.t_reason('c0000000-0000-4000-8000-000000000001'), 'repeat', '... flagged as a repeat');

-- Difficulty follows history: with 5+ completions the level is intermediate
select public.t_rec_piece('prod-int', 1::smallint, true, 8, 'intermediate', now() - interval '40 days');
select public.t_rec_piece('prod-beg', 1::smallint, true, 8, 'beginner', now() - interval '2 days');
select is(public.t_top('c0000000-0000-4000-8000-000000000001'), 'prod-int',
  'after 6 completions an intermediate piece beats a newer beginner one');

-- ---------------------------------------------------------------------------
-- get_today_session (T055 core): server-assigned local date, one session per day
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"c0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select is((public.get_today_session()->>'local_date')::date,
  (now() at time zone 'Asia/Karachi')::date, 'the local date comes from the stored time zone (FR-011)');
select is(public.get_today_session()->>'session_id', public.get_today_session()->>'session_id',
  'calling twice returns the same session for the day');
select is((select count(*)::int from public.daily_sessions where user_id = 'c0000000-0000-4000-8000-000000000001'), 1,
  'exactly one session row per user per local day');
select is(public.get_today_session()#>>'{piece,slug}', 'prod-int', 'the session carries the recommended piece');
select ok(public.get_today_session() ? 'resume_position', 'the session includes a resume position');

-- Progress (T060)
select lives_ok($$select public.update_session_progress((public.get_today_session()->>'session_id')::uuid, '{"stage":1,"index":3}')$$,
  'the owner can save the reading position');
select is(public.get_today_session()->'resume_position', '{"stage":1,"index":3}'::jsonb, 'the position is restored');

-- ---------------------------------------------------------------------------
-- complete_session (T061 core)
-- ---------------------------------------------------------------------------
select is((public.complete_session((public.get_today_session()->>'session_id')::uuid)->>'counts_for_streak')::boolean,
  true, 'an online completion counts for the streak');
select is((select minutes_credited from public.daily_sessions where user_id = 'c0000000-0000-4000-8000-000000000001'),
  8::smallint, 'a Summary session credits est_minutes (FR-027)');
select is(public.complete_session((public.get_today_session()->>'session_id')::uuid)->>'streak',
  (select current::text from public.streaks where user_id = 'c0000000-0000-4000-8000-000000000001'),
  'completing again the same day is idempotent (FR-024)');
select isnt((select first_session_completed_at from public.profiles where user_id = 'c0000000-0000-4000-8000-000000000001'),
  null, 'the first completion is recorded on the profile');

-- Another user's session cannot be touched
select set_config('request.jwt.claims',
  '{"sub":"c0000000-0000-4000-8000-000000000099","role":"authenticated"}', true);
select throws_ok(
  $$select public.complete_session((select id from public.daily_sessions where user_id = 'c0000000-0000-4000-8000-000000000001'))$$,
  'P0002', null, 'a user cannot complete someone else''s session');

-- ---------------------------------------------------------------------------
-- record_first_session (onboarding's bundled first session)
-- ---------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, is_anonymous) values
  ('c0000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true);
update public.profiles set daily_minutes = 5, format = 'read', timezone = 'UTC'
  where user_id = 'c0000000-0000-4000-8000-000000000002';
select set_config('request.jwt.claims',
  '{"sub":"c0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is((public.record_first_session('prod-beg', 'cards', now() - interval '1 minute')->>'streak')::int, 1,
  'the first session is filed as today''s completed session with Day 1 streak');
select is(public.get_today_session()#>>'{piece,slug}', 'prod-beg',
  'Today then shows that completed session instead of offering a second one');
select is(public.record_first_session('prod-beg', 'cards', now())->>'recorded', 'false',
  'recording again is a no-op');

select * from finish();
rollback;
