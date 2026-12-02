-- T038: full-text search vector, built when a piece is published (FR-028).
-- Weights: title (A) > topics, goal names and source (B) > hook and one-liner (C).
-- Published content is locked (0006), so the vector stays in step with what users see.
-- search_content (T077) queries this column.

create function public.content_search_vector(p_piece_id uuid) returns tsvector
language sql stable set search_path = '' as $$
  select
    setweight(to_tsvector('english', coalesce(p.title, '')), 'A')
    || setweight(to_tsvector('english', coalesce(
         (select string_agg(topic, ' ') from public.piece_topics where piece_id = p.id), '')), 'B')
    || setweight(to_tsvector('english', coalesce(
         (select string_agg(g.name, ' ') from public.piece_goals pg
          join public.goals g on g.id = pg.goal_id where pg.piece_id = p.id), '')), 'B')
    || setweight(to_tsvector('english',
         coalesce(p.source_title, '') || ' ' || coalesce(p.source_author, '')), 'B')
    || setweight(to_tsvector('english', coalesce(p.hook, '') || ' ' || coalesce(p.one_liner, '')), 'C')
  from public.content_pieces p where p.id = p_piece_id;
$$;

-- Publishing is a status-only update (content of published pieces is locked), so the stored
-- row and its child rows are exactly what goes live.
create function public.content_pieces_search_on_publish() returns trigger
language plpgsql as $$
begin
  if new.status = 'published' and old.status is distinct from 'published' then
    new.search_vector := public.content_search_vector(new.id);
  end if;
  return new;
end;
$$;

create trigger content_pieces_search_on_publish
before update of status on public.content_pieces
for each row execute function public.content_pieces_search_on_publish();

create index content_pieces_search_idx on public.content_pieces using gin (search_vector);

-- Backfill pieces already published (e.g. by earlier seeds).
update public.content_pieces set search_vector = public.content_search_vector(id)
where status = 'published';
