-- T081–T085 (server side): who may play a piece's audio, and the saved listening position.
-- Tests: supabase/tests/audio.test.sql.
--
-- FR-033: Free users have audio for their Today session piece only (today's local date);
-- Premium users for every published piece. The app plays audio through a short-lived signed URL
-- from Storage; the listener read policy below makes Storage refuse to sign anything else.

alter table public.piece_views add column audio_position_sec integer
  check (audio_position_sec is null or audio_position_sec >= 0);

create function public.can_play_audio(p_user_id uuid, p_piece_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.content_pieces where id = p_piece_id and status = 'published')
    and (public.has_premium(p_user_id)
         or exists (
           select 1 from public.daily_sessions s join public.profiles p on p.user_id = s.user_id
           where s.user_id = p_user_id and s.piece_id = p_piece_id
             and s.local_date = (now() at time zone coalesce(p.timezone, 'UTC'))::date));
$$;
revoke execute on function public.can_play_audio(uuid, uuid) from public, anon, authenticated;

-- Path convention (0008): <piece_id>/<file>. Anything else is never readable by listeners.
create function public.audio_object_piece(p_name text) returns uuid
language sql immutable set search_path = '' as $$
  select case when split_part(p_name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(p_name, '/', 1)::uuid end;
$$;

-- The policy runs as the caller, so it needs a function `authenticated` may execute. This one
-- answers only for the caller (auth.uid()), never for another user. (Calling the revoked
-- can_play_audio directly from the policy crashed this Postgres build with a segfault instead of
-- raising a permission error.)
create function public.can_play_audio_object(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.can_play_audio((select auth.uid()), public.audio_object_piece(p_name));
$$;
revoke execute on function public.can_play_audio_object(text) from public, anon;
grant execute on function public.can_play_audio_object(text) to authenticated;

create policy audio_listener_read on storage.objects for select to authenticated
  using (bucket_id = 'audio' and public.can_play_audio_object(name));

-- ---------------------------------------------------------------------------
-- get_audio: what the player needs for a piece.
-- → { allowed, reason: null | 'premium' | 'unavailable', audio: {path, duration_sec,
--     narrator_type} | null, position_sec }
-- ---------------------------------------------------------------------------
create function public.get_audio(p_piece_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  a public.audio_assets;
  ok boolean;
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  select * into a from public.audio_assets where piece_id = p_piece_id order by created_at desc limit 1;
  ok := public.can_play_audio(uid, p_piece_id);
  return jsonb_build_object(
    'allowed', ok and a.id is not null,
    'reason', case when a.id is null
                     or not exists (select 1 from public.content_pieces
                                    where id = p_piece_id and status = 'published') then 'unavailable'
                   when not ok then 'premium' end,
    'audio', case when a.id is not null and ok then jsonb_build_object(
               'path', a.storage_path, 'duration_sec', a.duration_sec,
               'narrator_type', a.narrator_type) end,
    'position_sec', (select audio_position_sec from public.piece_views
                     where user_id = uid and piece_id = p_piece_id));
end;
$$;

-- ---------------------------------------------------------------------------
-- save_audio_position (T083, FR-031)
-- ---------------------------------------------------------------------------
create function public.save_audio_position(p_piece_id uuid, p_position_sec integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if p_position_sec is null or p_position_sec < 0 then
    raise exception 'Invalid position' using errcode = '22023';
  end if;
  if not public.can_play_audio(uid, p_piece_id) then
    return jsonb_build_object('ok', false);
  end if;
  insert into public.piece_views (user_id, piece_id, audio_position_sec)
  values (uid, p_piece_id, p_position_sec)
  on conflict (user_id, piece_id) do update set audio_position_sec = excluded.audio_position_sec;
  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.get_audio(uuid), public.save_audio_position(uuid, integer)
  from public, anon;
grant execute on function public.get_audio(uuid), public.save_audio_position(uuid, integer)
  to authenticated;
