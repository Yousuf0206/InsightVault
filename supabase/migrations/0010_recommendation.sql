-- T054 (+ DB core of T055, T060, T061, T062): daily session recommendation and lifecycle.
-- Tests: supabase/tests/recommendation.test.sql. Edge Functions today-session and
-- complete-session are thin authenticated wrappers around get_today_session/complete_session.
--
-- Ranking (see the test file header for the full rule):
--   unseen goal-matched (primary > size-eligible > difficulty fit > newest)
--   → unseen other goals, closest first ('no_goal_match')
--   → least recently completed goal-matched ('repeat')
-- Sizing (FR-006): 5 → cards; 10 → summary if est_minutes ≤ 10 else cards ('no_short_summary');
-- 15 → summary. Mirrors planSession() in packages/shared/src/session.ts.

create function public.recommend_piece(p_user_id uuid)
returns table (piece_id uuid, session_type text, fallback_reason text)
language plpgsql stable security definer set search_path = '' as $$
declare
  mins smallint;
  level int;
  pick record;
  tier text;
begin
  select daily_minutes into mins from public.profiles where user_id = p_user_id;
  if mins is null then return; end if;

  select case when count(*) < 5 then 1 when count(*) < 15 then 2 else 3 end into level
  from public.piece_views where user_id = p_user_id and completed_at is not null;

  with my_goals as (
    select goal_id from public.profile_goals where user_id = p_user_id
  ), done as (
    select v.piece_id, v.completed_at from public.piece_views v
    where v.user_id = p_user_id and v.completed_at is not null
  ), my_topics as (
    select distinct t.topic from public.piece_topics t join done d on d.piece_id = t.piece_id
  ), c as (
    select p.id, p.est_minutes, p.published_at, d.completed_at,
      exists (select 1 from public.piece_goals pg join my_goals g on g.goal_id = pg.goal_id
              where pg.piece_id = p.id and pg.is_primary) as primary_match,
      exists (select 1 from public.piece_goals pg join my_goals g on g.goal_id = pg.goal_id
              where pg.piece_id = p.id) as any_match,
      (mins <> 10 or p.est_minutes <= 10) as size_ok,
      abs(case p.difficulty when 'beginner' then 1 when 'advanced' then 3 else 2 end - level) as diff_gap,
      (select count(*) from public.piece_topics t join my_topics m on m.topic = t.topic
       where t.piece_id = p.id) as shared_topics
    from public.content_pieces p
    left join done d on d.piece_id = p.id
    where p.status = 'published'
  )
  select c.*,
    case when c.completed_at is null and c.any_match then 'match'
         when c.completed_at is null then 'other'
         when c.any_match then 'repeat'
         else 'other_repeat' end as tier
  into pick
  from c
  order by
    case when c.completed_at is null and c.any_match then 0
         when c.completed_at is null then 1
         when c.any_match then 2
         else 3 end,
    c.completed_at nulls first,                       -- repeats: least recently completed first
    c.primary_match desc,
    c.size_ok desc,
    case when c.completed_at is null and not c.any_match
         then c.shared_topics else 0 end desc,         -- other goals: closest first
    c.diff_gap,
    c.published_at desc nulls last,
    c.id
  limit 1;

  if not found then return; end if;
  tier := pick.tier;

  piece_id := pick.id;
  session_type := case when mins = 5 or not pick.size_ok then 'cards' else 'summary' end;
  fallback_reason := case
    when tier = 'other' then 'no_goal_match'
    when tier in ('repeat', 'other_repeat') then 'repeat'
    when mins = 10 and not pick.size_ok then 'no_short_summary'
  end;
  return next;
end;
$$;
revoke execute on function public.recommend_piece(uuid) from public, anon, authenticated;

-- Reader-facing piece payload: editor/workflow fields removed.
create function public.reader_piece(p_piece_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.get_piece_payload(p_piece_id)
    - array['status', 'authorId', 'contentUpdatedAt', 'publishAt', 'publishedAt',
            'flashcardPoints', 'aiAssisted'];
$$;
revoke execute on function public.reader_piece(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- get_today_session (T055): one session per user per server-assigned local date (FR-006, FR-011)
-- ---------------------------------------------------------------------------
create function public.get_today_session() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  tz text;
  mins smallint;
  today date;
  s public.daily_sessions%rowtype;
  r record;
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  select timezone, daily_minutes into tz, mins from public.profiles where user_id = uid;
  if not found then raise exception 'Profile not found' using errcode = 'P0002'; end if;
  if mins is null then raise exception 'Finish onboarding first' using errcode = '55000'; end if;

  today := (now() at time zone tz)::date;
  select * into s from public.daily_sessions where user_id = uid and local_date = today;

  -- A piece unpublished before the session was completed leaves Today (US3 scenario 7).
  if found and s.completed_at is null
     and not exists (select 1 from public.content_pieces where id = s.piece_id and status = 'published') then
    delete from public.daily_sessions where id = s.id;
    found := false;
  end if;

  if not found then
    select * into r from public.recommend_piece(uid);
    if not found then
      raise exception 'No published content yet' using errcode = 'P0002';
    end if;
    insert into public.daily_sessions (user_id, local_date, piece_id, session_type, fallback_reason)
    values (uid, today, r.piece_id, r.session_type, r.fallback_reason)
    on conflict (user_id, local_date) do nothing;
    select * into s from public.daily_sessions where user_id = uid and local_date = today;
  end if;

  return jsonb_build_object(
    'session_id', s.id,
    'local_date', s.local_date,
    'session_type', s.session_type,
    'fallback_reason', s.fallback_reason,
    'resume_position', s.progress,
    'started_at', s.started_at,
    'completed_at', s.completed_at,
    'piece', public.reader_piece(s.piece_id)
  );
end;
$$;
revoke execute on function public.get_today_session() from public, anon;
grant execute on function public.get_today_session() to authenticated;

-- ---------------------------------------------------------------------------
-- update_session_progress (T060, FR-009)
-- ---------------------------------------------------------------------------
create function public.update_session_progress(p_session_id uuid, p_position jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  update public.daily_sessions
  set progress = coalesce(p_position, '{}'::jsonb), started_at = coalesce(started_at, now())
  where id = p_session_id and user_id = (select auth.uid()) and completed_at is null;
  return jsonb_build_object('ok', found);
end;
$$;
revoke execute on function public.update_session_progress(uuid, jsonb) from public, anon;
grant execute on function public.update_session_progress(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- complete_session (T061): server time, stored time zone, minutes by type, basic streak.
-- Offline replay (FR-026): a client time counts for the streak only if it is plausible and
-- synced within 72 h; otherwise it counts toward totals only.
-- Streak freezes and the nightly rollover are added in T073.
-- ---------------------------------------------------------------------------
create function public.complete_session(p_session_id uuid, p_client_completed_at timestamptz default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  s public.daily_sessions%rowtype;
  est smallint;
  tz text;
  now_ts timestamptz := now();
  completed timestamptz;
  counts boolean;
  counted date;
  st public.streaks%rowtype;
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  select * into s from public.daily_sessions where id = p_session_id and user_id = uid for update;
  if not found then raise exception 'Session not found' using errcode = 'P0002'; end if;

  if s.completed_at is null then
    select p.est_minutes into est from public.content_pieces p where p.id = s.piece_id;
    select timezone into tz from public.profiles where user_id = uid;

    if p_client_completed_at is null then
      completed := now_ts;
      counts := true;
    elsif p_client_completed_at <= now_ts + interval '5 minutes'
          and p_client_completed_at >= coalesce(s.started_at, s.created_at) - interval '5 minutes' then
      completed := p_client_completed_at;
      counts := now_ts - p_client_completed_at <= interval '72 hours';
    else
      completed := now_ts;   -- implausible device time: totals only
      counts := false;
    end if;
    counted := (completed at time zone tz)::date;

    update public.daily_sessions set
      completed_at = completed,
      client_completed_at = p_client_completed_at,
      synced_at = now_ts,
      started_at = coalesce(started_at, completed),
      counts_for_streak = counts,
      minutes_credited = case when s.session_type = 'cards' then 5 else coalesce(est, 5) end
    where id = s.id;

    insert into public.piece_views (user_id, piece_id, completed_at)
    values (uid, s.piece_id, completed)
    on conflict (user_id, piece_id) do update set completed_at = excluded.completed_at;

    update public.profiles set first_session_completed_at = coalesce(first_session_completed_at, completed)
    where user_id = uid;

    insert into public.streaks (user_id) values (uid) on conflict (user_id) do nothing;
    select * into st from public.streaks where user_id = uid for update;
    -- At most one completion per local date counts (FR-024); older dates never rewrite it.
    if counts and (st.last_counted_local_date is null or counted > st.last_counted_local_date) then
      update public.streaks set
        current = case when st.last_counted_local_date = counted - 1 then st.current + 1 else 1 end,
        longest = greatest(st.longest,
                           case when st.last_counted_local_date = counted - 1 then st.current + 1 else 1 end),
        last_counted_local_date = counted,
        updated_at = now_ts
      where user_id = uid;
    end if;
    select * into s from public.daily_sessions where id = s.id;
  end if;

  select * into st from public.streaks where user_id = uid;
  return jsonb_build_object(
    'streak', coalesce(st.current, 0),
    'longest_streak', coalesce(st.longest, 0),
    'freezes_available', coalesce(st.freezes_available, 0),
    'insights_collected', (select count(*) from public.piece_views where user_id = uid and completed_at is not null),
    'counted_local_date', (s.completed_at at time zone (select timezone from public.profiles where user_id = uid))::date,
    'counts_for_streak', s.counts_for_streak,
    'minutes_credited', s.minutes_credited
  );
end;
$$;
revoke execute on function public.complete_session(uuid, timestamptz) from public, anon;
grant execute on function public.complete_session(uuid, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- record_first_session: the onboarding session runs on bundled content, possibly offline, so it
-- has no daily_sessions row. When the app syncs, this files it as that day's completed session
-- (same 72-hour rule via complete_session), so Today doesn't offer a second Day-1 session or
-- repeat the starter piece, and the Day-1 streak counts. Does nothing if that day already has a
-- session or the piece isn't published.
-- ---------------------------------------------------------------------------
create function public.record_first_session(p_piece_slug text, p_session_type text, p_completed_at timestamptz)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  tz text;
  pid uuid;
  sid uuid;
  at timestamptz := least(p_completed_at, now());
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if p_session_type not in ('cards', 'summary') then
    raise exception 'Invalid session type' using errcode = '22023';
  end if;
  select timezone into tz from public.profiles where user_id = uid;
  select id into pid from public.content_pieces where slug = p_piece_slug and status = 'published';
  if tz is null or pid is null then return jsonb_build_object('recorded', false); end if;

  insert into public.daily_sessions (user_id, local_date, piece_id, session_type, started_at)
  values (uid, (at at time zone tz)::date, pid, p_session_type, at)
  on conflict (user_id, local_date) do nothing
  returning id into sid;
  if sid is null then return jsonb_build_object('recorded', false); end if;

  return public.complete_session(sid, p_completed_at) || jsonb_build_object('recorded', true);
end;
$$;
revoke execute on function public.record_first_session(text, text, timestamptz) from public, anon;
grant execute on function public.record_first_session(text, text, timestamptz) to authenticated;
