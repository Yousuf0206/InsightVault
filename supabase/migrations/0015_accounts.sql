-- T090: keep an anonymous user's data when they sign in (US8 scenarios 1–2).
-- Tests: supabase/tests/accounts.test.sql.
--
-- Normal case: the app links the new identity to the anonymous user (linkIdentity for Apple and
-- Google, updateUser({ email }) + a code for email), so the user id and every row stay as they
-- are. This file covers the other case: the identity already belongs to an account (for example
-- created on another device). The app then
--   1. asks for a one-time merge token while still signed in anonymously (create_merge_token),
--   2. signs in to the existing account,
--   3. redeems the token (claim_merge): the anonymous user's data moves into the account,
--      nothing the account already has is overwritten or removed, and the anonymous user is
--      deleted.

create table public.account_merge_tokens (
  token_hash text primary key,
  anon_user_id uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.account_merge_tokens enable row level security; -- no policies: functions only

create function public.create_merge_token() returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if coalesce(((select auth.jwt())->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Only a guest session can be merged' using errcode = '55000';
  end if;
  delete from public.account_merge_tokens where anon_user_id = uid or expires_at < now();
  insert into public.account_merge_tokens (token_hash, anon_user_id, expires_at)
  values (encode(extensions.digest(token, 'sha256'), 'hex'), uid, now() + interval '15 minutes');
  return token;
end;
$$;

-- Moves p_from's data into p_to. Never overwrites or removes what p_to already has.
create function public.merge_users(p_from uuid, p_to uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  moved_saves int;
  moved_sessions int;
begin
  -- Profile: an account that never finished onboarding takes the guest's answers.
  update public.profiles t set
    daily_minutes = f.daily_minutes, format = f.format, timezone = f.timezone,
    reminder_time = coalesce(t.reminder_time, f.reminder_time),
    onboarding_completed_at = f.onboarding_completed_at
  from public.profiles f
  where t.user_id = p_to and f.user_id = p_from and t.daily_minutes is null
    and f.daily_minutes is not null;
  update public.profiles t set first_session_completed_at =
    least(coalesce(t.first_session_completed_at, f.first_session_completed_at),
          coalesce(f.first_session_completed_at, t.first_session_completed_at))
  from public.profiles f where t.user_id = p_to and f.user_id = p_from;
  insert into public.profile_goals (user_id, goal_id)
  select p_to, goal_id from public.profile_goals
  where user_id = p_from and not exists (select 1 from public.profile_goals where user_id = p_to);

  -- Saves (no limit: merging never removes and isn't the user adding) and collections.
  insert into public.saved_items (user_id, item_type, item_id, piece_id, created_at)
  select p_to, item_type, item_id, piece_id, created_at from public.saved_items where user_id = p_from
  on conflict (user_id, item_type, item_id) do nothing;
  get diagnostics moved_saves = row_count;

  with src as (
    select c.id as old_id, c.name, c.created_at, gen_random_uuid() as new_id
    from public.collections c where c.user_id = p_from
  ), ins as (
    insert into public.collections (id, user_id, name, created_at)
    select new_id, p_to, name, created_at from src returning id
  )
  insert into public.collection_items (collection_id, saved_item_id, added_at)
  select src.new_id, t.id, ci.added_at
  from src
  join public.collection_items ci on ci.collection_id = src.old_id
  join public.saved_items f on f.id = ci.saved_item_id
  join public.saved_items t on t.user_id = p_to and t.item_type = f.item_type and t.item_id = f.item_id
  on conflict do nothing;

  -- Sessions: a day the account has no session for moves over; on a shared day the completed
  -- session wins (the account's, if both are completed).
  delete from public.daily_sessions t using public.daily_sessions f
  where t.user_id = p_to and f.user_id = p_from and t.local_date = f.local_date
    and t.completed_at is null and f.completed_at is not null;
  update public.daily_sessions f set user_id = p_to
  where f.user_id = p_from
    and not exists (select 1 from public.daily_sessions t where t.user_id = p_to and t.local_date = f.local_date);
  get diagnostics moved_sessions = row_count;

  insert into public.piece_views (user_id, piece_id, first_seen_at, completed_at, audio_position_sec)
  select p_to, piece_id, first_seen_at, completed_at, audio_position_sec
  from public.piece_views where user_id = p_from
  on conflict (user_id, piece_id) do update set
    first_seen_at = least(public.piece_views.first_seen_at, excluded.first_seen_at),
    completed_at = coalesce(public.piece_views.completed_at, excluded.completed_at),
    audio_position_sec = coalesce(public.piece_views.audio_position_sec, excluded.audio_position_sec);

  update public.quiz_answers set user_id = p_to where user_id = p_from;
  insert into public.streak_excused_days (user_id, local_date)
  select p_to, local_date from public.streak_excused_days where user_id = p_from
  on conflict do nothing;
  insert into public.streak_freeze_log (user_id, local_date, freezes_remaining, created_at, sent_at)
  select p_to, local_date, freezes_remaining, created_at, sent_at
  from public.streak_freeze_log where user_id = p_from
  on conflict do nothing;

  -- Devices follow the person (T106); notification prefs only if the account has none.
  update public.push_devices set user_id = p_to where user_id = p_from;
  insert into public.notification_prefs (user_id, daily_enabled, streak_enabled)
  select p_to, daily_enabled, streak_enabled from public.notification_prefs where user_id = p_from
  on conflict (user_id) do nothing;
  update public.notification_log set user_id = p_to where user_id = p_from;

  -- A purchase made as a guest moves over only if the account has no entitlement row
  -- (RevenueCat transfers the purchase itself when the app logs in with the account id).
  insert into public.entitlements (user_id, is_premium, plan, trial_ends_at, expires_at, store, updated_at)
  select p_to, is_premium, plan, trial_ends_at, expires_at, store, updated_at
  from public.entitlements where user_id = p_from
  on conflict (user_id) do nothing;

  perform public.refresh_streak(p_to);
  return jsonb_build_object('saves', moved_saves, 'sessions', moved_sessions);
end;
$$;
revoke execute on function public.merge_users(uuid, uuid) from public, anon, authenticated;

create function public.claim_merge(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  t public.account_merge_tokens;
  result jsonb;
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if coalesce(((select auth.jwt())->>'is_anonymous')::boolean, false) then
    raise exception 'Sign in to your account first' using errcode = '55000';
  end if;
  select * into t from public.account_merge_tokens
  where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
  for update;
  if not found or t.used_at is not null or t.expires_at < now() then
    raise exception 'This link has expired. Your guest data is still on the device; try again.'
      using errcode = 'P0002';
  end if;
  if t.anon_user_id = uid then
    return jsonb_build_object('merged', false, 'saves', 0, 'sessions', 0);
  end if;
  if not exists (select 1 from auth.users where id = t.anon_user_id and is_anonymous) then
    raise exception 'Only a guest account can be merged' using errcode = '55000';
  end if;

  result := public.merge_users(t.anon_user_id, uid);
  update public.account_merge_tokens set used_at = now() where token_hash = t.token_hash;
  delete from auth.users where id = t.anon_user_id;
  return result || jsonb_build_object('merged', true);
end;
$$;

revoke execute on function public.create_merge_token(), public.claim_merge(text) from public, anon;
grant execute on function public.create_merge_token(), public.claim_merge(text) to authenticated;
