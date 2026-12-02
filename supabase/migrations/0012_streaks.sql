-- T073, T074, T076: streaks, freezes, progress and the hourly rollover.
-- Tests: supabase/tests/streaks.test.sql.
--
-- The streak is recomputed from history rather than incremented, so offline syncs arriving out of
-- order, retries and the hourly job all give the same answer:
--   * a counted day is the local date a completion counted for (counted_local_date, fixed at
--     completion from the stored time zone, FR-011), and only if counts_for_streak (72h rule,
--     FR-026); at most one per date (FR-024)
--   * each counted day adds 1; reaching a multiple of 7 earns a freeze, holding at most 2 (FR-025)
--   * each missed day uses a freeze if one is held (the streak continues but doesn't grow);
--     otherwise the streak resets to 0
--   * today is never missed until it ends; days skipped by a time-zone change are excused
--     (US5 scenario 6)

alter table public.daily_sessions add column counted_local_date date;
update public.daily_sessions s set counted_local_date = (s.completed_at at time zone p.timezone)::date
from public.profiles p where p.user_id = s.user_id and s.completed_at is not null;
create index daily_sessions_counted_idx on public.daily_sessions (user_id, counted_local_date)
  where counts_for_streak;

-- Local days skipped when the stored time zone jumps east (they neither count nor break).
create table public.streak_excused_days (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  local_date date not null,
  primary key (user_id, local_date)
);

-- One row per freeze used; the streak-rollover function sends them to PostHog as
-- streak_freeze_used and stamps sent_at.
create table public.streak_freeze_log (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  local_date date not null,
  freezes_remaining smallint not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  primary key (user_id, local_date)
);

-- Server-only tables: no policies, so only security-definer functions and the service role reach them.
alter table public.streak_excused_days enable row level security;
alter table public.streak_freeze_log enable row level security;

create function public.profiles_timezone_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  old_today date := (now() at time zone old.timezone)::date;
  new_today date := (now() at time zone new.timezone)::date;
begin
  if new_today > old_today then
    insert into public.streak_excused_days (user_id, local_date)
    select new.user_id, d::date from generate_series(old_today, new_today - 1, interval '1 day') d
    on conflict do nothing;
  end if;
  return null;
end;
$$;
create trigger profiles_timezone_changed
after update of timezone on public.profiles
for each row
when (old.timezone is not null and new.timezone is distinct from old.timezone)
execute function public.profiles_timezone_changed();

-- ---------------------------------------------------------------------------
-- compute_streak: the pure rule above, evaluated up to p_today (a local date).
-- ---------------------------------------------------------------------------
create function public.compute_streak(p_user_id uuid, p_today date)
returns table (current_streak int, longest_streak int, freezes smallint, last_counted date,
               freeze_days date[])
language plpgsql stable security definer set search_path = '' as $$
declare
  days date[];
  excused date[];
  today date;
  d date;
  i int := 1;
  n int;
  cur int := 0;
  best int := 0;
  fz int := 0;
  last date;
  used date[] := '{}';
begin
  select array_agg(x order by x) into days from (
    select distinct counted_local_date as x from public.daily_sessions
    where user_id = p_user_id and counts_for_streak and counted_local_date is not null) s;
  if days is null then
    return query select 0, 0, 0::smallint, null::date, '{}'::date[];
    return;
  end if;
  select coalesce(array_agg(local_date), '{}') into excused
  from public.streak_excused_days where user_id = p_user_id;

  n := array_length(days, 1);
  -- After moving west, the last counted day can be "tomorrow" in the new zone.
  today := greatest(p_today, days[n]);
  d := days[1];
  while d <= today loop
    if i <= n and days[i] = d then
      cur := cur + 1;
      last := d;
      i := i + 1;
      if cur % 7 = 0 and fz < 2 then fz := fz + 1; end if;
      best := greatest(best, cur);
    elsif d = today or d = any (excused) then
      null;
    elsif cur > 0 then
      if fz > 0 then
        fz := fz - 1;
        used := used || d;
      else
        cur := 0;
      end if;
    end if;
    d := d + 1;
  end loop;

  return query select cur, best, fz::smallint, last, used;
end;
$$;
revoke execute on function public.compute_streak(uuid, date) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- refresh_streak: recompute for the user's current local date, store it, log freezes used.
-- ---------------------------------------------------------------------------
create function public.refresh_streak(p_user_id uuid) returns public.streaks
language plpgsql security definer set search_path = '' as $$
declare
  tz text;
  r record;
  st public.streaks;
begin
  select timezone into tz from public.profiles where user_id = p_user_id;
  select * into r from public.compute_streak(p_user_id, (now() at time zone coalesce(tz, 'UTC'))::date);

  insert into public.streaks as s (user_id, current, longest, last_counted_local_date,
                                   freezes_available, days_since_last_freeze_earned, updated_at)
  values (p_user_id, r.current_streak, r.longest_streak, r.last_counted, r.freezes,
          r.current_streak % 7, now())
  on conflict (user_id) do update set
    current = excluded.current,
    longest = greatest(s.longest, excluded.longest),
    last_counted_local_date = excluded.last_counted_local_date,
    freezes_available = excluded.freezes_available,
    days_since_last_freeze_earned = excluded.days_since_last_freeze_earned,
    updated_at = excluded.updated_at
  returning * into st;

  -- Keep the log equal to the freezes the history uses now (a late sync can give one back).
  delete from public.streak_freeze_log
  where user_id = p_user_id and sent_at is null and local_date <> all (r.freeze_days);
  insert into public.streak_freeze_log (user_id, local_date, freezes_remaining)
  select p_user_id, d, r.freezes from unnest(r.freeze_days) d
  on conflict do nothing;

  return st;
end;
$$;
revoke execute on function public.refresh_streak(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- complete_session (T061 → T073/T076): same contract as 0010; the streak is now recomputed and
-- the counted local date stored. Offline replay keeps the 72-hour and plausibility rules.
-- ---------------------------------------------------------------------------
create or replace function public.complete_session(p_session_id uuid,
                                                   p_client_completed_at timestamptz default null)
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
  st public.streaks;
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

    update public.daily_sessions set
      completed_at = completed,
      client_completed_at = p_client_completed_at,
      synced_at = now_ts,
      started_at = coalesce(started_at, completed),
      counts_for_streak = counts,
      counted_local_date = (completed at time zone tz)::date,
      minutes_credited = case when s.session_type = 'cards' then 5 else coalesce(est, 5) end
    where id = s.id;

    insert into public.piece_views (user_id, piece_id, completed_at)
    values (uid, s.piece_id, completed)
    on conflict (user_id, piece_id) do update set completed_at = excluded.completed_at;

    update public.profiles set first_session_completed_at = coalesce(first_session_completed_at, completed)
    where user_id = uid;

    select * into s from public.daily_sessions where id = s.id;
  end if;

  st := public.refresh_streak(uid);
  return jsonb_build_object(
    'streak', st.current,
    'longest_streak', st.longest,
    'freezes_available', st.freezes_available,
    'insights_collected', (select count(*) from public.piece_views
                           where user_id = uid and completed_at is not null),
    'counted_local_date', s.counted_local_date,
    'counts_for_streak', s.counts_for_streak,
    'minutes_credited', s.minutes_credited
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- get_progress (T074, FR-023, US5 scenario 4)
-- ---------------------------------------------------------------------------
create function public.get_progress() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  st public.streaks;
  today date;
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where user_id = uid) then
    raise exception 'Profile not found' using errcode = 'P0002';
  end if;
  st := public.refresh_streak(uid);
  today := (now() at time zone (select coalesce(timezone, 'UTC') from public.profiles where user_id = uid))::date;
  return jsonb_build_object(
    'current_streak', st.current,
    'longest_streak', st.longest,
    'freezes_available', st.freezes_available,
    'max_freezes', 2,
    'insights', (select count(*) from public.piece_views where user_id = uid and completed_at is not null),
    'sessions', (select count(*) from public.daily_sessions where user_id = uid and completed_at is not null),
    'minutes', (select coalesce(sum(minutes_credited), 0) from public.daily_sessions
                where user_id = uid and completed_at is not null),
    'today_completed', exists (select 1 from public.daily_sessions where user_id = uid
                               and counts_for_streak and counted_local_date = today),
    'last_counted_local_date', st.last_counted_local_date
  );
end;
$$;
revoke execute on function public.get_progress() from public, anon;
grant execute on function public.get_progress() to authenticated;

-- ---------------------------------------------------------------------------
-- Hourly rollover (T073): users with a running streak whose last counted day is before yesterday
-- may have missed a day. Recomputing uses a freeze or resets the streak.
-- ---------------------------------------------------------------------------
create function public.run_streak_rollover() returns int
language plpgsql security definer set search_path = '' as $$
declare
  n int := 0;
  u uuid;
begin
  for u in
    select s.user_id from public.streaks s join public.profiles p on p.user_id = s.user_id
    where s.current > 0
      and s.last_counted_local_date < (now() at time zone coalesce(p.timezone, 'UTC'))::date - 1
  loop
    perform public.refresh_streak(u);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Unsent streak_freeze_used events, for the streak-rollover Edge Function.
create function public.pending_freeze_events(p_limit int default 500) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('user_id', user_id, 'local_date', local_date,
                                               'freezes_remaining', freezes_remaining)
                            order by created_at), '[]')
  from (select * from public.streak_freeze_log where sent_at is null
        order by created_at limit p_limit) e;
$$;

create function public.ack_freeze_events(p_events jsonb) returns int
language sql security definer set search_path = '' as $$
  with done as (
    update public.streak_freeze_log l set sent_at = now()
    from jsonb_array_elements(p_events) e
    where l.user_id = (e->>'user_id')::uuid and l.local_date = (e->>'local_date')::date
      and l.sent_at is null
    returning 1)
  select count(*)::int from done;
$$;

revoke execute on function public.run_streak_rollover(), public.pending_freeze_events(int),
  public.ack_freeze_events(jsonb) from public, anon, authenticated;
grant execute on function public.run_streak_rollover(), public.pending_freeze_events(int),
  public.ack_freeze_events(jsonb) to service_role;

-- Schedule: hourly. If Vault holds 'project_url' and 'service_role_key', call the Edge Function
-- (rollover + PostHog events); otherwise run the rollover in SQL so streaks stay correct and the
-- events wait in streak_freeze_log.
create extension if not exists pg_net;

create function public.schedule_streak_rollover() returns void
language plpgsql security definer set search_path = '' as $$
declare
  url text;
  key text;
begin
  begin
    select decrypted_secret into url from vault.decrypted_secrets where name = 'project_url';
    select decrypted_secret into key from vault.decrypted_secrets where name = 'service_role_key';
  exception when others then
    url := null;
  end;
  if url is not null and key is not null then
    perform net.http_post(
      url := url || '/functions/v1/streak-rollover',
      headers := jsonb_build_object('Authorization', 'Bearer ' || key,
                                    'Content-Type', 'application/json'),
      body := '{}'::jsonb);
  else
    perform public.run_streak_rollover();
  end if;
end;
$$;
revoke execute on function public.schedule_streak_rollover() from public, anon, authenticated;

select cron.schedule('streak-rollover', '5 * * * *', 'select public.schedule_streak_rollover()');
