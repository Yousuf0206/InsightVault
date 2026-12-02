-- T048: exports one published starter piece per goal (by primary goal, oldest first) as JSON
-- for apps/mobile/src/starter-content/pieces.json. Regenerate with:
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -At \
--     -f apps/mobile/scripts/export-starter-content.sql > apps/mobile/src/starter-content/pieces.json
-- Then run prettier on the JSON. Pieces are matched to server content by slug.
select jsonb_pretty(jsonb_object_agg(g.slug, x.piece order by g.sort_order))
from public.goals g
cross join lateral (
  select get_piece_payload(p.id)
           - array['id', 'status', 'authorId', 'contentUpdatedAt', 'publishAt', 'publishedAt',
                   'audio', 'flashcardPoints', 'aiAssisted', 'formats']
         as piece
  from public.content_pieces p
  join public.piece_goals pg on pg.piece_id = p.id and pg.is_primary and pg.goal_id = g.id
  where p.status = 'published'
  order by p.published_at, p.slug
  limit 1
) x;
