-- T066, T070 (+ stable idea-card identity for saved cards): the Stash.
-- Tests: supabase/tests/stash.test.sql.
--
-- Free users: 20 saves, 1 collection; Premium: unlimited (FR-021). Limits only block adding:
-- nothing is ever removed, so a lapsed Premium user above a limit keeps everything and can add
-- again once under the limit or resubscribed. A limit hit is an answer, not an error, so the app
-- can show a non-blocking message (T071).

-- ---------------------------------------------------------------------------
-- Saved idea cards keep their identity across CMS edits.
-- save_piece (0008) deleted and re-inserted every card on each edit, which would orphan saved
-- cards. Cards now carry their id through the editor payload: an edit updates the card in place,
-- a reorder keeps ids, a removed card is deleted. Change detection still compares only
-- title/body (piece_sections), so ids alone never count as an edit or void an approval.
-- Security invoker, like save_piece: RLS limits card writes to editors.
-- ---------------------------------------------------------------------------
create function public.write_idea_cards(p_piece_id uuid, p_cards jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  kept uuid[] := '{}';
  e jsonb;
  ord bigint;
  cid uuid;
begin
  for e, ord in select x.e, x.ord from jsonb_array_elements(p_cards) with ordinality x(e, ord) loop
    cid := null;
    -- 1. the editor sent this card's id
    if e->>'id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select id into cid from public.idea_cards
      where id = (e->>'id')::uuid and piece_id = p_piece_id and id <> all (kept);
    end if;
    -- 2. payloads without ids: an unchanged card keeps its id
    if cid is null then
      select id into cid from public.idea_cards
      where piece_id = p_piece_id and id <> all (kept)
        and title = coalesce(e->>'title', '') and body = coalesce(e->>'body', '')
      order by position limit 1;
    end if;

    if cid is null then
      insert into public.idea_cards (piece_id, position, title, body)
      values (p_piece_id, ord, coalesce(e->>'title', ''), coalesce(e->>'body', ''))
      returning id into cid;
    else
      update public.idea_cards
      set position = ord, title = coalesce(e->>'title', ''), body = coalesce(e->>'body', '')
      where id = cid;
    end if;
    kept := kept || cid;
  end loop;

  delete from public.idea_cards where piece_id = p_piece_id and id <> all (kept);
end;
$$;
revoke execute on function public.write_idea_cards(uuid, jsonb) from public, anon;
grant execute on function public.write_idea_cards(uuid, jsonb) to authenticated;

-- Same as 0008 except the idea-card block, which now calls write_idea_cards.
create or replace function public.save_piece(p_piece_id uuid, p jsonb) returns uuid
language plpgsql set search_path = '' as $$
declare
  pid uuid := p_piece_id;
  incoming jsonb;
  current_sections jsonb;
  unknown text;
begin
  -- Normalise incoming sections to exactly the stored shape (drops unknown keys).
  incoming := jsonb_build_object(
    'keyInsights', coalesce((select jsonb_agg(jsonb_build_object(
        'heading', coalesce(e->>'heading', ''), 'body', coalesce(e->>'body', '')) order by ord)
      from jsonb_array_elements(coalesce(p->'keyInsights', '[]')) with ordinality x(e, ord)), '[]'),
    'ideaCards', coalesce((select jsonb_agg(jsonb_build_object(
        'title', coalesce(e->>'title', ''), 'body', coalesce(e->>'body', '')) order by ord)
      from jsonb_array_elements(coalesce(p->'ideaCards', '[]')) with ordinality x(e, ord)), '[]'),
    'quizQuestions', coalesce((select jsonb_agg(jsonb_build_object(
        'prompt', coalesce(e->>'prompt', ''), 'options', coalesce(e->'options', '[]'),
        'correctIndex', coalesce((e->>'correctIndex')::int, 0),
        'explanation', coalesce(e->>'explanation', '')) order by ord)
      from jsonb_array_elements(coalesce(p->'quizQuestions', '[]')) with ordinality x(e, ord)), '[]'),
    'flashcardPoints', coalesce((select jsonb_agg(jsonb_build_object(
        'front', coalesce(e->>'front', ''), 'back', coalesce(e->>'back', '')) order by ord)
      from jsonb_array_elements(coalesce(p->'flashcardPoints', '[]')) with ordinality x(e, ord)), '[]'),
    'goals', coalesce((select jsonb_agg(jsonb_build_object(
        'slug', e->>'slug', 'isPrimary', coalesce((e->>'isPrimary')::boolean, false))
        order by g.sort_order)
      from jsonb_array_elements(coalesce(p->'goals', '[]')) e
      left join public.goals g on g.slug = e->>'slug'), '[]'),
    'topics', coalesce((select jsonb_agg(t order by t) from (
        select distinct btrim(t) as t from jsonb_array_elements_text(coalesce(p->'topics', '[]')) t
        where btrim(t) <> '') d), '[]')
  );

  select e->>'slug' into unknown from jsonb_array_elements(incoming->'goals') e
  where not exists (select 1 from public.goals g where g.slug = e->>'slug') limit 1;
  if found then
    raise exception 'Unknown goal: %', unknown using errcode = '22023';
  end if;

  if pid is null then
    insert into public.content_pieces (slug, title, author_id)
    values (p->>'slug', coalesce(p->>'title', ''), (select auth.uid()))
    returning id into pid;
  end if;

  update public.content_pieces set
    slug = coalesce(p->>'slug', slug),
    title = coalesce(p->>'title', ''),
    hook = coalesce(p->>'hook', ''),
    application_section = coalesce(p->>'applicationSection', ''),
    one_liner = coalesce(p->>'oneLiner', ''),
    source_type = coalesce(p#>>'{source,type}', 'book'),
    source_title = case when p#>>'{source,type}' = 'book'
                        then nullif(btrim(p#>>'{source,title}'), '') end,
    source_author = case when p#>>'{source,type}' = 'book'
                         then nullif(btrim(p#>>'{source,author}'), '') end,
    difficulty = p->>'difficulty',
    est_minutes = (p->>'estMinutes')::smallint,
    formats = coalesce((select array_agg(f) from jsonb_array_elements_text(p->'formats') f), '{}'),
    tier = coalesce(p->>'tier', 'free'),
    ai_assisted = coalesce((p->>'aiAssisted')::boolean, false)
  where id = pid;
  if not found then
    raise exception 'Content piece % not found or not editable', pid using errcode = '42501';
  end if;

  current_sections := public.piece_sections(pid);

  if current_sections->'keyInsights' is distinct from incoming->'keyInsights' then
    delete from public.key_insights where piece_id = pid;
    insert into public.key_insights (piece_id, position, heading, body)
    select pid, ord, e->>'heading', e->>'body'
    from jsonb_array_elements(incoming->'keyInsights') with ordinality x(e, ord);
  end if;

  if current_sections->'ideaCards' is distinct from incoming->'ideaCards' then
    perform public.write_idea_cards(pid, coalesce(p->'ideaCards', '[]'));
  end if;

  if current_sections->'quizQuestions' is distinct from incoming->'quizQuestions' then
    delete from public.quiz_questions where piece_id = pid;
    insert into public.quiz_questions (piece_id, position, prompt, options, correct_index, explanation)
    select pid, ord, e->>'prompt', e->'options', (e->>'correctIndex')::smallint, e->>'explanation'
    from jsonb_array_elements(incoming->'quizQuestions') with ordinality x(e, ord);
  end if;

  if current_sections->'flashcardPoints' is distinct from incoming->'flashcardPoints' then
    delete from public.flashcard_points where piece_id = pid;
    insert into public.flashcard_points (piece_id, position, front, back)
    select pid, ord, e->>'front', e->>'back'
    from jsonb_array_elements(incoming->'flashcardPoints') with ordinality x(e, ord);
  end if;

  if current_sections->'goals' is distinct from incoming->'goals' then
    delete from public.piece_goals where piece_id = pid;
    insert into public.piece_goals (piece_id, goal_id, is_primary)
    select pid, g.id, (e->>'isPrimary')::boolean
    from jsonb_array_elements(incoming->'goals') e join public.goals g on g.slug = e->>'slug';
  end if;

  if current_sections->'topics' is distinct from incoming->'topics' then
    delete from public.piece_topics where piece_id = pid;
    insert into public.piece_topics (piece_id, topic)
    select pid, t from jsonb_array_elements_text(incoming->'topics') t;
  end if;

  return pid;
end;
$$;

-- The editor and reader payloads now include each card's id (piece_sections stays id-free so
-- save_piece's comparison ignores ids). Same as 0008 plus the trailing 'ideaCards' override.
create or replace function public.get_piece_payload(p_piece_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select public.piece_sections(p.id) || jsonb_build_object(
    'id', p.id, 'title', p.title, 'slug', p.slug, 'hook', p.hook,
    'applicationSection', p.application_section, 'oneLiner', p.one_liner,
    'source', case when p.source_type = 'book'
                   then jsonb_build_object('type', 'book', 'title', coalesce(p.source_title, ''),
                                           'author', coalesce(p.source_author, ''))
                   else jsonb_build_object('type', 'original') end,
    'difficulty', p.difficulty, 'estMinutes', p.est_minutes, 'formats', to_jsonb(p.formats),
    'tier', p.tier, 'aiAssisted', p.ai_assisted, 'status', p.status, 'authorId', p.author_id,
    'contentUpdatedAt', p.content_updated_at, 'publishAt', p.publish_at,
    'publishedAt', p.published_at,
    'audio', coalesce((select jsonb_agg(jsonb_build_object(
                         'id', a.id, 'storagePath', a.storage_path, 'durationSec', a.duration_sec,
                         'narratorType', a.narrator_type) order by a.created_at)
                       from public.audio_assets a where a.piece_id = p.id), '[]'),
    'ideaCards', coalesce((select jsonb_agg(jsonb_build_object(
                             'id', c.id, 'title', c.title, 'body', c.body) order by c.position)
                           from public.idea_cards c where c.piece_id = p.id), '[]'))
  from public.content_pieces p where p.id = p_piece_id;
$$;

-- ---------------------------------------------------------------------------
-- Saved items remember their piece, so a saved card whose piece is unpublished (or whose card an
-- editor removed) still shows the piece title and source (FR-022).
-- ---------------------------------------------------------------------------
alter table public.saved_items
  add column piece_id uuid references public.content_pieces (id) on delete set null;
create index saved_items_user_created_idx on public.saved_items (user_id, created_at desc);

create function public.has_premium(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select e.is_premium and (e.expires_at is null or e.expires_at > now())
                   from public.entitlements e where e.user_id = p_user_id), false);
$$;
revoke execute on function public.has_premium(uuid) from public, anon, authenticated;

create function public.stash_limits(p_user_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'premium', prem,
    'saves_used', (select count(*) from public.saved_items where user_id = p_user_id),
    'saves_limit', case when prem then null else 20 end,
    'collections_used', (select count(*) from public.collections where user_id = p_user_id),
    'collections_limit', case when prem then null else 1 end)
  from (select public.has_premium(p_user_id) as prem) x;
$$;
revoke execute on function public.stash_limits(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- toggle_save (T066, FR-019, FR-021): save or unsave a published piece or idea card.
-- → { saved, limit_reached, saved_item_id, limits }
-- ---------------------------------------------------------------------------
create function public.toggle_save(p_item_type text, p_item_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  existing uuid;
  pid uuid;
  sid uuid;
  lim jsonb;
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if p_item_type is null or p_item_type not in ('piece', 'card') then
    raise exception 'Invalid item type' using errcode = '22023';
  end if;
  -- Serialise this user's stash writes so two quick taps can't both pass the limit check.
  perform pg_advisory_xact_lock(hashtextextended('stash:' || uid::text, 0));

  -- Unsaving is always allowed, including items that are no longer available.
  delete from public.saved_items
  where user_id = uid and item_type = p_item_type and item_id = p_item_id
  returning id into existing;
  if existing is not null then
    return jsonb_build_object('saved', false, 'limit_reached', false, 'saved_item_id', null,
                              'limits', public.stash_limits(uid));
  end if;

  if p_item_type = 'piece' then
    select id into pid from public.content_pieces where id = p_item_id and status = 'published';
  else
    select c.piece_id into pid from public.idea_cards c
    join public.content_pieces p on p.id = c.piece_id
    where c.id = p_item_id and p.status = 'published';
  end if;
  if pid is null then raise exception 'Item not found' using errcode = 'P0002'; end if;

  lim := public.stash_limits(uid);
  if (lim->>'saves_limit') is not null
     and (lim->>'saves_used')::int >= (lim->>'saves_limit')::int then
    return jsonb_build_object('saved', false, 'limit_reached', true, 'saved_item_id', null,
                              'limits', lim);
  end if;

  insert into public.saved_items (user_id, item_type, item_id, piece_id)
  values (uid, p_item_type, p_item_id, pid)
  returning id into sid;
  return jsonb_build_object('saved', true, 'limit_reached', false, 'saved_item_id', sid,
                            'limits', public.stash_limits(uid));
end;
$$;

-- ---------------------------------------------------------------------------
-- create_collection (T066, FR-020, FR-021). Rename, delete and adding/removing items go through
-- RLS (0005): unlimited, own rows only.
-- → { collection_id, limit_reached, limits }
-- ---------------------------------------------------------------------------
create function public.create_collection(p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  nm text := btrim(coalesce(p_name, ''));
  cid uuid;
  lim jsonb;
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if length(nm) not between 1 and 80 then
    raise exception 'Collection name must be 1–80 characters' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('stash:' || uid::text, 0));

  lim := public.stash_limits(uid);
  if (lim->>'collections_limit') is not null
     and (lim->>'collections_used')::int >= (lim->>'collections_limit')::int then
    return jsonb_build_object('collection_id', null, 'limit_reached', true, 'limits', lim);
  end if;

  insert into public.collections (user_id, name) values (uid, nm) returning id into cid;
  return jsonb_build_object('collection_id', cid, 'limit_reached', false,
                            'limits', public.stash_limits(uid));
end;
$$;

-- ---------------------------------------------------------------------------
-- get_stash (T070): the caller's saved items, newest first, showing the latest published version
-- (edits show through). Unpublished pieces and removed cards keep title + source with
-- available = false and no content (FR-022).
-- → { items: [...], collections: [...], limits }
-- ---------------------------------------------------------------------------
create function public.get_stash() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  return jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'saved_item_id', s.id,
        'item_type', s.item_type,
        'item_id', s.item_id,
        'saved_at', s.created_at,
        'available', coalesce(p.status = 'published' and (s.item_type = 'piece' or c.id is not null),
                              false),
        'piece', case when p.id is not null then jsonb_build_object(
          'id', p.id,
          'title', p.title,
          'source', case when p.source_type = 'book'
                         then jsonb_build_object('type', 'book', 'title', coalesce(p.source_title, ''),
                                                 'author', coalesce(p.source_author, ''))
                         else jsonb_build_object('type', 'original') end,
          'hook', case when p.status = 'published' then p.hook end,
          'one_liner', case when p.status = 'published' then p.one_liner end,
          'est_minutes', p.est_minutes) end,
        'card', case when c.id is not null and p.status = 'published'
                     then jsonb_build_object('title', c.title, 'body', c.body) end,
        'collection_ids', coalesce((select jsonb_agg(ci.collection_id order by ci.added_at)
                                    from public.collection_items ci
                                    where ci.saved_item_id = s.id), '[]'))
        order by s.created_at desc, s.id)
      from public.saved_items s
      left join public.idea_cards c on s.item_type = 'card' and c.id = s.item_id
      left join public.content_pieces p on p.id = s.piece_id
      where s.user_id = uid), '[]'),
    'collections', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', k.id, 'name', k.name, 'created_at', k.created_at,
        'item_count', (select count(*) from public.collection_items ci where ci.collection_id = k.id))
        order by k.created_at, k.id)
      from public.collections k where k.user_id = uid), '[]'),
    'limits', public.stash_limits(uid));
end;
$$;

-- ---------------------------------------------------------------------------
-- get_reader_piece: opens a summary outside Today, for published pieces the caller saved (as a
-- piece or one of its cards) or had as a session. Discover (Phase 8) widens this with the
-- Free/Premium rules (T080).
-- ---------------------------------------------------------------------------
create function public.get_reader_piece(p_piece_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if not exists (select 1 from public.content_pieces where id = p_piece_id and status = 'published')
     or not (exists (select 1 from public.saved_items
                     where user_id = uid and piece_id = p_piece_id)
             or exists (select 1 from public.daily_sessions
                        where user_id = uid and piece_id = p_piece_id)) then
    raise exception 'Piece not available' using errcode = 'P0002';
  end if;
  return public.reader_piece(p_piece_id);
end;
$$;

revoke execute on function public.toggle_save(text, uuid), public.create_collection(text),
  public.get_stash(), public.get_reader_piece(uuid) from public, anon;
grant execute on function public.toggle_save(text, uuid), public.create_collection(text),
  public.get_stash(), public.get_reader_piece(uuid) to authenticated;
