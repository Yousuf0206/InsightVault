-- T106–T108: push devices, reminder settings and the data send-notifications works from
-- (FR-047..FR-050, US11). The decision of what to send lives in
-- supabase/functions/send-notifications/plan.ts (tested in test.ts); the 2-per-day cap is also
-- enforced here, in log_notification, so no bug or overlapping run can exceed it.

-- One logical notification per key (e.g. 'daily:2026-11-26', 'trial_24h:<trial end>').
alter table public.notification_log add column dedupe_key text;
create unique index notification_log_user_key_idx on public.notification_log (user_id, dedupe_key);

-- ---------------------------------------------------------------------------- devices (T106)

-- Registers this device's Expo push token for the signed-in user. A token is unique: if it was
-- registered by another user on this device (sign-out, account switch), it moves to this one.
create function public.register_push_device(p_token text, p_platform text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  device_id uuid;
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if p_platform not in ('ios', 'android') then
    raise exception 'Unknown platform' using errcode = '22023';
  end if;
  if p_token is null or p_token !~ '^(Exponent|Expo)PushToken\[.+\]$' then
    raise exception 'Invalid push token' using errcode = '22023';
  end if;
  insert into public.push_devices (user_id, platform, expo_push_token, last_seen_at, disabled_at)
  values (uid, p_platform, p_token, now(), null)
  on conflict (expo_push_token) do update set
    user_id = excluded.user_id, platform = excluded.platform, last_seen_at = now(), disabled_at = null
  returning id into device_id;
  return device_id;
end;
$$;

create function public.unregister_push_device(p_token text) returns void
language sql security definer set search_path = '' as $$
  update public.push_devices set disabled_at = now()
  where expo_push_token = p_token and user_id = (select auth.uid());
$$;

-- Expo reported these tokens invalid (DeviceNotRegistered). Service role only.
create function public.disable_push_tokens(p_tokens text[]) returns int
language sql security definer set search_path = '' as $$
  with d as (
    update public.push_devices set disabled_at = now()
    where expo_push_token = any (p_tokens) and disabled_at is null returning 1
  ) select count(*)::int from d;
$$;

-- ---------------------------------------------------------------------------- settings (T107)

-- Suggested reminder time: when the user finished their first session, on the half hour
-- (US11 scenario 1); 20:00 if unknown.
create function public.suggested_reminder_time(p_user uuid) returns time
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select make_time(extract(hour from local)::int,
                      case when extract(minute from local) < 30 then 0 else 30 end, 0)
     from (select p.first_session_completed_at at time zone p.timezone as local
           from public.profiles p where p.user_id = p_user) x where local is not null),
    time '20:00');
$$;

create function public.get_notification_settings() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'daily_enabled', coalesce(np.daily_enabled, true),
    'streak_enabled', coalesce(np.streak_enabled, true),
    'reminder_time', to_char(coalesce(p.reminder_time, public.suggested_reminder_time(p.user_id)), 'HH24:MI'),
    'reminder_time_set', p.reminder_time is not null,
    'timezone', p.timezone)
  from public.profiles p
  left join public.notification_prefs np on np.user_id = p.user_id
  where p.user_id = (select auth.uid());
$$;

create function public.set_notification_settings(
  p_daily_enabled boolean, p_streak_enabled boolean, p_reminder_time time
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  insert into public.notification_prefs (user_id, daily_enabled, streak_enabled, updated_at)
  values (uid, coalesce(p_daily_enabled, true), coalesce(p_streak_enabled, true), now())
  on conflict (user_id) do update set
    daily_enabled = coalesce(p_daily_enabled, public.notification_prefs.daily_enabled),
    streak_enabled = coalesce(p_streak_enabled, public.notification_prefs.streak_enabled),
    updated_at = now();
  if p_reminder_time is not null then
    update public.profiles set reminder_time = p_reminder_time where user_id = uid;
  end if;
  return public.get_notification_settings();
end;
$$;

-- ---------------------------------------------------------------------------- sending (T108)

-- Everything the planner needs, one row per user with at least one active device.
create function public.notification_candidates(p_now timestamptz) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  return (select coalesce(jsonb_agg(row_to_json(c)::jsonb), '[]'::jsonb) from (
    select
      p.user_id,
      p.timezone,
      (p_now at time zone p.timezone)::date as local_date,
      to_char(p_now at time zone p.timezone, 'HH24:MI') as local_time,
      to_char(coalesce(p.reminder_time, public.suggested_reminder_time(p.user_id)), 'HH24:MI') as reminder_time,
      coalesce(np.daily_enabled, true) as daily_enabled,
      coalesce(np.streak_enabled, true) as streak_enabled,
      exists (select 1 from public.daily_sessions s
              where s.user_id = p.user_id and s.completed_at is not null
                and (s.local_date = (p_now at time zone p.timezone)::date
                     or s.counted_local_date = (p_now at time zone p.timezone)::date)) as session_done_today,
      coalesce(st.current, 0) as streak_current,
      coalesce(st.freezes_available, 0) as freezes_available,
      (coalesce(st.current, 0) > 0
        and st.last_counted_local_date = (p_now at time zone p.timezone)::date - 1) as streak_at_risk,
      case when e.is_premium and e.auto_renew and e.trial_ends_at > p_now then e.trial_ends_at end as trial_ends_at,
      coalesce((select jsonb_agg(jsonb_build_object('type', l.type, 'key', l.dedupe_key))
                from public.notification_log l
                where l.user_id = p.user_id and l.local_date = (p_now at time zone p.timezone)::date),
               '[]'::jsonb) as sent_today,
      coalesce((select jsonb_agg(l.dedupe_key) from public.notification_log l
                where l.user_id = p.user_id and l.type = 'trial_ending'), '[]'::jsonb) as sent_trial_keys,
      (select jsonb_agg(jsonb_build_object('id', d.id, 'token', d.expo_push_token))
       from public.push_devices d where d.user_id = p.user_id and d.disabled_at is null) as devices
    from public.profiles p
    left join public.notification_prefs np on np.user_id = p.user_id
    left join public.streaks st on st.user_id = p.user_id
    left join public.entitlements e on e.user_id = p.user_id
    where exists (select 1 from public.push_devices d where d.user_id = p.user_id and d.disabled_at is null)
  ) c);
end;
$$;

-- Records one notification before it is sent. Returns false (and records nothing) if the user
-- already has 2 for that local date (FR-049) or this key was already sent.
create function public.log_notification(
  p_user uuid, p_type text, p_local_date date, p_key text, p_device_ids uuid[]
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  inserted int;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 17));
  if (select count(*) from public.notification_log
      where user_id = p_user and local_date = p_local_date) >= 2 then
    return false;
  end if;
  insert into public.notification_log (user_id, type, local_date, dedupe_key, device_ids)
  values (p_user, p_type, p_local_date, p_key, coalesce(p_device_ids, '{}'))
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics inserted = row_count;
  return inserted = 1;
end;
$$;

revoke execute on function public.disable_push_tokens(text[]),
  public.notification_candidates(timestamptz),
  public.log_notification(uuid, text, date, text, uuid[]),
  public.suggested_reminder_time(uuid)
  from public, anon, authenticated;
revoke execute on function public.register_push_device(text, text), public.unregister_push_device(text),
  public.get_notification_settings(), public.set_notification_settings(boolean, boolean, time)
  from public, anon;
grant execute on function public.register_push_device(text, text), public.unregister_push_device(text),
  public.get_notification_settings(), public.set_notification_settings(boolean, boolean, time)
  to authenticated;

-- Every 15 minutes (plan.md "Notification priority"), once Vault holds 'project_url' and
-- 'service_role_key' (same setup as streak-rollover).
create function public.schedule_send_notifications() returns void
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
      url := url || '/functions/v1/send-notifications',
      headers := jsonb_build_object('Authorization', 'Bearer ' || key, 'Content-Type', 'application/json'),
      body := '{}'::jsonb);
  end if;
end;
$$;
revoke execute on function public.schedule_send_notifications() from public, anon, authenticated;

select cron.schedule('send-notifications', '*/15 * * * *', 'select public.schedule_send_notifications()');
