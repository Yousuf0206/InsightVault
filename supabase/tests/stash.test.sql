-- T066, T070: Stash limits, get_stash, get_reader_piece, and stable idea-card ids (0011).
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

-- ---------------------------------------------------------------------------
-- Fixtures: hide the seed library; users A (free), B (other), P (Premium)
-- ---------------------------------------------------------------------------
update public.content_pieces set status = 'unpublished' where status = 'published';

insert into auth.users (id, instance_id, aud, role, is_anonymous) values
  ('d0000000-0000-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true),
  ('d0000000-0000-4000-8000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true),
  ('d0000000-0000-4000-8000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true);
insert into public.entitlements (user_id, is_premium) values
  ('d0000000-0000-4000-8000-00000000000c', true);

-- Publish rules are a deferred constraint trigger that never fires here (rollback).
create function public.t_piece(p_slug text, p_cards int default 5) returns uuid
language plpgsql as $$
declare pid uuid;
begin
  insert into public.content_pieces (slug, title, hook, one_liner, source_type, source_title,
                                     source_author, est_minutes, status)
  values (p_slug, 'Title ' || p_slug, 'Hook ' || p_slug, 'One-liner', 'book', 'A Book', 'An Author',
          6, 'draft')
  returning id into pid;
  insert into public.idea_cards (piece_id, position, title, body)
  select pid, i, 'Card ' || i, 'Body ' || i from generate_series(1, p_cards) i;
  update public.content_pieces set status = 'published' where id = pid;
  return pid;
end;
$$;
create function public.t_card(p_slug text, p_pos int) returns uuid language sql as $$
  select c.id from public.idea_cards c join public.content_pieces p on p.id = c.piece_id
  where p.slug = p_slug and c.position = p_pos;
$$;
create function public.t_pid(p_slug text) returns uuid language sql as $$
  select id from public.content_pieces where slug = p_slug;
$$;
create function public.t_as(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

select public.t_piece('s-main');
select public.t_piece('s-' || i) from generate_series(1, 25) i;

-- ---------------------------------------------------------------------------
-- Saving and unsaving (FR-019)
-- ---------------------------------------------------------------------------
select public.t_as('d0000000-0000-4000-8000-00000000000a');

select is((public.toggle_save('piece', public.t_pid('s-main'))->>'saved')::boolean, true, 'a free user can save a summary');
select is(jsonb_array_length(public.get_stash()->'items'), 1, '... and it appears in the Stash');
select is(public.get_stash()#>>'{items,0,piece,title}', 'Title s-main', '... with its title');
select is((public.get_stash()#>>'{items,0,available}')::boolean, true, '... marked available');
select is((public.toggle_save('piece', public.t_pid('s-main'))->>'saved')::boolean, false, 'saving again unsaves (US4 scenario 2)');
select is(jsonb_array_length(public.get_stash()->'items'), 0, '... and it leaves the Stash');

select is((public.toggle_save('card', public.t_card('s-main', 2))->>'saved')::boolean, true, 'an idea card can be saved');
select is(public.get_stash()#>>'{items,0,card,body}', 'Body 2', '... and the Stash shows the card text');
select is(public.get_stash()#>>'{items,0,piece,title}', 'Title s-main', '... and the piece it came from');

select throws_ok($$select public.toggle_save('quote', gen_random_uuid())$$, '22023', null, 'an unknown item type is rejected');
select throws_ok($$select public.toggle_save('piece', gen_random_uuid())$$, 'P0002', null, 'an unknown piece cannot be saved');

-- ---------------------------------------------------------------------------
-- Free limits (FR-021): 20 saves, 1 collection, never removing anything
-- ---------------------------------------------------------------------------
select public.toggle_save('piece', public.t_pid('s-' || i)) from generate_series(1, 19) i;
select is((public.get_stash()#>>'{limits,saves_used}')::int, 20, 'a free user can reach 20 saves');
select is(public.toggle_save('piece', public.t_pid('s-20'))->>'limit_reached', 'true', 'the 21st save reports the limit');
select is((public.get_stash()#>>'{limits,saves_used}')::int, 20, '... saves nothing and removes nothing');
select is((public.toggle_save('piece', public.t_pid('s-1'))->>'saved')::boolean, false, 'unsaving is always allowed at the limit');
select is((public.toggle_save('piece', public.t_pid('s-20'))->>'saved')::boolean, true, '... and frees a slot');

select isnt(public.create_collection('  Work ideas ')->>'collection_id', null, 'a free user can create one collection');
select is(public.get_stash()#>>'{collections,0,name}', 'Work ideas', '... with a trimmed name');
select is(public.create_collection('Second')->>'limit_reached', 'true', 'a second collection reports the limit');
select is(jsonb_array_length(public.get_stash()->'collections'), 1, '... and is not created');
select throws_ok($$select public.create_collection('   ')$$, '22023', null, 'a blank collection name is rejected');

-- ---------------------------------------------------------------------------
-- Premium and lapsed Premium (US4 scenario 6)
-- ---------------------------------------------------------------------------
select public.t_as('d0000000-0000-4000-8000-00000000000c');
select public.toggle_save('piece', public.t_pid('s-' || i)) from generate_series(1, 21) i;
select is((public.get_stash()#>>'{limits,saves_used}')::int, 21, 'Premium saves are unlimited');
select is(public.get_stash()#>'{limits,saves_limit}', 'null'::jsonb, '... and report no limit');
select public.create_collection('One');
select isnt(public.create_collection('Two')->>'collection_id', null, 'Premium collections are unlimited');

update public.entitlements set expires_at = now() - interval '1 day'
  where user_id = 'd0000000-0000-4000-8000-00000000000c';
select is(public.toggle_save('piece', public.t_pid('s-22'))->>'limit_reached', 'true', 'after Premium lapses, new saves above the limit are blocked');
select is(jsonb_array_length(public.get_stash()->'items'), 21, '... but all 21 items stay visible');
select is(jsonb_array_length(public.get_stash()->'collections'), 2, '... and both collections stay');
select public.toggle_save('piece', public.t_pid('s-' || i)) from generate_series(1, 2) i;
select is((public.toggle_save('piece', public.t_pid('s-22'))->>'saved')::boolean, true, 'once under the limit, a lapsed user can save again');

-- ---------------------------------------------------------------------------
-- Collections: one item in several collections (FR-020); own rows only
-- ---------------------------------------------------------------------------
set local role authenticated;
insert into public.collection_items (collection_id, saved_item_id)
select k.id, s.id from public.collections k, public.saved_items s
where s.item_id = public.t_pid('s-22');
reset role;
select is(jsonb_array_length((select i->'collection_ids' from jsonb_array_elements(public.get_stash()->'items') i
                              where i->>'item_id' = public.t_pid('s-22')::text)), 2,
  'an item can belong to more than one collection');

select public.t_as('d0000000-0000-4000-8000-00000000000b');
select is(jsonb_array_length(public.get_stash()->'items'), 0, 'another user sees none of these saves');

-- ---------------------------------------------------------------------------
-- Edited, unpublished and removed content (FR-022, edge cases)
-- ---------------------------------------------------------------------------
select public.t_as('d0000000-0000-4000-8000-00000000000a');
update public.content_pieces set status = 'unpublished' where slug = 'main' or slug = 's-main';
update public.idea_cards set body = 'Edited body' where id = public.t_card('s-main', 2);
update public.content_pieces set status = 'published' where slug = 's-main';
select is((select i#>>'{card,body}' from jsonb_array_elements(public.get_stash()->'items') i
           where i->>'item_type' = 'card'), 'Edited body', 'the Stash shows the latest published version of a card');

update public.content_pieces set status = 'unpublished' where slug = 's-main';
select is((select (i->>'available')::boolean from jsonb_array_elements(public.get_stash()->'items') i
           where i->>'item_type' = 'card'), false, 'a card from an unpublished piece is marked not available');
select is((select i#>>'{piece,title}' from jsonb_array_elements(public.get_stash()->'items') i
           where i->>'item_type' = 'card'), 'Title s-main', '... keeping its piece title');
select is((select i->'card' from jsonb_array_elements(public.get_stash()->'items') i
           where i->>'item_type' = 'card'), 'null'::jsonb, '... without its content');

-- ---------------------------------------------------------------------------
-- get_reader_piece (widened in 0013): published pieces open; unpublished ones do not
-- ---------------------------------------------------------------------------
select is(public.get_reader_piece(public.t_pid('s-20'))->>'title', 'Title s-20', 'a saved piece opens in the reader');
select throws_ok($$select public.get_reader_piece(public.t_pid('s-main'))$$, 'P0002', null, 'an unpublished piece does not');

-- ---------------------------------------------------------------------------
-- Idea cards keep their ids through CMS edits (save_piece → write_idea_cards)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', null, true);
create temporary table t_ids as
  select position, id from public.idea_cards where piece_id = public.t_pid('s-main');

-- Editor payload: reverse the order and edit what was card 1; ids travel with the cards.
select public.save_piece(public.t_pid('s-main'),
  public.get_piece_payload(public.t_pid('s-main')) || jsonb_build_object('ideaCards',
    (select jsonb_agg(case when (c->>'title') = 'Card 1' then c || '{"body":"Rewritten"}' else c end
                      order by ord desc)
     from jsonb_array_elements(public.get_piece_payload(public.t_pid('s-main'))->'ideaCards')
          with ordinality x(c, ord))));
select is((select id from public.idea_cards where title = 'Card 1' and piece_id = public.t_pid('s-main')),
          (select id from t_ids where position = 1), 'an edited, reordered card keeps its id');
select is((select position from public.idea_cards where title = 'Card 1' and piece_id = public.t_pid('s-main')),
          5::smallint, '... at its new position');

select * from finish();
rollback;
