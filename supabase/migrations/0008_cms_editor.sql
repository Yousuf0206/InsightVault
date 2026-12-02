-- T029 (DB side): CMS editor load/save. Payload shape = ContentPieceInput in packages/shared
-- (camelCase) plus read-only workflow fields. Security invoker: RLS limits writes to editors.
-- save_piece rewrites only the sections that changed, so saving an unchanged piece does not
-- bump its version or void an approval.

create function public.piece_sections(p_piece_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'keyInsights', coalesce((select jsonb_agg(jsonb_build_object('heading', heading, 'body', body)
                                              order by position)
                             from public.key_insights where piece_id = p_piece_id), '[]'),
    'ideaCards', coalesce((select jsonb_agg(jsonb_build_object('title', title, 'body', body)
                                            order by position)
                           from public.idea_cards where piece_id = p_piece_id), '[]'),
    'quizQuestions', coalesce((select jsonb_agg(jsonb_build_object(
                                 'prompt', prompt, 'options', options,
                                 'correctIndex', correct_index, 'explanation', explanation)
                                 order by position)
                               from public.quiz_questions where piece_id = p_piece_id), '[]'),
    'flashcardPoints', coalesce((select jsonb_agg(jsonb_build_object('front', front, 'back', back)
                                                  order by position)
                                 from public.flashcard_points where piece_id = p_piece_id), '[]'),
    'goals', coalesce((select jsonb_agg(jsonb_build_object('slug', g.slug, 'isPrimary', pg.is_primary)
                                        order by g.sort_order)
                       from public.piece_goals pg join public.goals g on g.id = pg.goal_id
                       where pg.piece_id = p_piece_id), '[]'),
    'topics', coalesce((select jsonb_agg(topic order by topic)
                        from public.piece_topics where piece_id = p_piece_id), '[]')
  );
$$;

create function public.get_piece_payload(p_piece_id uuid) returns jsonb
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
                       from public.audio_assets a where a.piece_id = p.id), '[]'))
  from public.content_pieces p where p.id = p_piece_id;
$$;

create function public.save_piece(p_piece_id uuid, p jsonb) returns uuid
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
    delete from public.idea_cards where piece_id = pid;
    insert into public.idea_cards (piece_id, position, title, body)
    select pid, ord, e->>'title', e->>'body'
    from jsonb_array_elements(incoming->'ideaCards') with ordinality x(e, ord);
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

revoke execute on function public.save_piece(uuid, jsonb), public.get_piece_payload(uuid),
  public.piece_sections(uuid) from public, anon;
grant execute on function public.save_piece(uuid, jsonb), public.get_piece_payload(uuid),
  public.piece_sections(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- T036: audio files. Private bucket: editors upload and manage files; the app will get signed
-- URLs from the server so free users only reach the Today piece's audio (FR-033, T081/T099).
-- Object path convention: <piece_id>/<random>.<ext>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('audio', 'audio', false, 104857600,
        array['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/wav', 'audio/ogg'])
on conflict (id) do nothing;

create policy audio_editor_read on storage.objects for select to authenticated
  using (bucket_id = 'audio' and (select public.is_editor()));
create policy audio_editor_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'audio' and (select public.is_editor()));
create policy audio_editor_update on storage.objects for update to authenticated
  using (bucket_id = 'audio' and (select public.is_editor()))
  with check (bucket_id = 'audio' and (select public.is_editor()));
create policy audio_editor_delete on storage.objects for delete to authenticated
  using (bucket_id = 'audio' and (select public.is_editor()));
