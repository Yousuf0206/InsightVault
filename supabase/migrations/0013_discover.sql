-- T077, T080 (+ Discover listing): browse, search, and the Premium preview.
-- Tests: supabase/tests/discover.test.sql.
--
-- Access (FR-043 table, FR-029): Free users read free-tier pieces in full and see a preview
-- (Hook + first insight) of Premium pieces; their Today session piece always opens in full.
-- Premium users read everything.

-- Can the caller read this published piece in full?
create function public.can_read_piece(p_user_id uuid, p_piece_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.content_pieces p where p.id = p_piece_id and p.status = 'published')
    and (
      (select tier from public.content_pieces where id = p_piece_id) = 'free'
      or public.has_premium(p_user_id)
      or exists (select 1 from public.daily_sessions s
                 where s.user_id = p_user_id and s.piece_id = p_piece_id));
$$;
revoke execute on function public.can_read_piece(uuid, uuid) from public, anon, authenticated;

-- Card shown in lists (Discover and search).
create function public.piece_card(p_user_id uuid, p_piece_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'slug', p.slug, 'title', p.title, 'hook', p.hook, 'tier', p.tier,
    'est_minutes', p.est_minutes, 'difficulty', p.difficulty,
    'source', case when p.source_type = 'book'
                   then jsonb_build_object('type', 'book', 'title', coalesce(p.source_title, ''),
                                           'author', coalesce(p.source_author, ''))
                   else jsonb_build_object('type', 'original') end,
    'goals', coalesce((select jsonb_agg(jsonb_build_object('slug', g.slug, 'isPrimary', pg.is_primary)
                                        order by g.sort_order)
                       from public.piece_goals pg join public.goals g on g.id = pg.goal_id
                       where pg.piece_id = p.id), '[]'),
    'has_audio', exists (select 1 from public.audio_assets a where a.piece_id = p.id),
    'locked', not public.can_read_piece(p_user_id, p.id),
    'completed', exists (select 1 from public.piece_views v where v.user_id = p_user_id
                         and v.piece_id = p.id and v.completed_at is not null))
  from public.content_pieces p where p.id = p_piece_id;
$$;
revoke execute on function public.piece_card(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- discover_pieces: every published piece, newest first (the app groups by goal, user's first).
-- → { pieces: [...], my_goals: [slug...] }
-- ---------------------------------------------------------------------------
create function public.discover_pieces() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  return jsonb_build_object(
    'pieces', coalesce((select jsonb_agg(public.piece_card(uid, p.id)
                                         order by p.published_at desc nulls last, p.id)
                        from public.content_pieces p where p.status = 'published'), '[]'),
    'my_goals', coalesce((select jsonb_agg(g.slug order by g.sort_order)
                          from public.profile_goals pg join public.goals g on g.id = pg.goal_id
                          where pg.user_id = uid), '[]'));
end;
$$;

-- ---------------------------------------------------------------------------
-- search_content (T077, FR-028): title > topics, goals, source > hook, one-liner (0007 weights).
-- Each word matches as a prefix so results appear while typing. Optional goal filter.
-- An empty result returns topic suggestions instead (US6 scenario 2).
-- → { results: [...], suggestions: [topic...] }
-- ---------------------------------------------------------------------------
create function public.search_content(p_query text, p_goal text default null, p_limit int default 30)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  words text[];
  q tsquery;
  res jsonb;
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if p_goal is not null and not exists (select 1 from public.goals where slug = p_goal) then
    raise exception 'Unknown goal' using errcode = '22023';
  end if;

  -- Letters and digits only, so user input can never break the tsquery syntax.
  select array_agg(w) into words
  from (select lower(m[1]) as w from regexp_matches(coalesce(p_query, ''), '([[:alnum:]]+)', 'g') m
        limit 8) x;
  if words is not null then
    select to_tsquery('english', string_agg(quote_literal(w) || ':*', ' & ')) into q
    from unnest(words) w;
  end if;

  select coalesce(jsonb_agg(public.piece_card(uid, r.id) order by r.rank desc, r.published_at desc), '[]')
  into res
  from (
    select p.id, p.published_at,
           case when q is null then 0 else ts_rank_cd(p.search_vector, q) end as rank
    from public.content_pieces p
    where p.status = 'published'
      and (q is null or p.search_vector @@ q)
      and (q is not null or p_goal is not null)   -- an empty query needs a goal filter
      and (p_goal is null or exists (select 1 from public.piece_goals pg join public.goals g on g.id = pg.goal_id
                                     where pg.piece_id = p.id and g.slug = p_goal))
    order by rank desc, p.published_at desc
    limit least(greatest(coalesce(p_limit, 30), 1), 100)
  ) r;

  return jsonb_build_object(
    'results', res,
    'suggestions', case when jsonb_array_length(res) > 0 then '[]'::jsonb else coalesce((
      select jsonb_agg(topic order by n desc, topic) from (
        select t.topic, count(*) as n from public.piece_topics t
        join public.content_pieces p on p.id = t.piece_id and p.status = 'published'
        group by t.topic order by n desc, t.topic limit 8) s), '[]') end);
end;
$$;

-- ---------------------------------------------------------------------------
-- get_reader_piece (0011 → widened): any published piece. Locked pieces return the preview only:
-- hook and the first key insight, with locked = true (FR-029).
-- ---------------------------------------------------------------------------
create or replace function public.get_reader_piece(p_piece_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  payload jsonb;
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if not exists (select 1 from public.content_pieces where id = p_piece_id and status = 'published') then
    raise exception 'Piece not available' using errcode = 'P0002';
  end if;
  payload := public.reader_piece(p_piece_id);
  if public.can_read_piece(uid, p_piece_id) then
    return payload || jsonb_build_object('locked', false);
  end if;
  return (payload - array['applicationSection', 'oneLiner', 'ideaCards', 'quizQuestions'])
    || jsonb_build_object(
         'keyInsights', coalesce(jsonb_path_query_array(payload, '$.keyInsights[0]'), '[]'),
         'locked', true);
end;
$$;

revoke execute on function public.discover_pieces(), public.search_content(text, text, int)
  from public, anon;
grant execute on function public.discover_pieces(), public.search_content(text, text, int)
  to authenticated;
