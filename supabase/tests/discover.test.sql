-- T077, T080: Discover listing, search and the Premium preview (0013).
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

update public.content_pieces set status = 'unpublished' where status = 'published';

insert into auth.users (id, instance_id, aud, role, is_anonymous) values
  ('f0000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true),
  ('f0000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true);
update public.profiles set daily_minutes = 10, format = 'read', timezone = 'UTC'
  where user_id in ('f0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000002');
insert into public.profile_goals (user_id, goal_id) values ('f0000000-0000-4000-8000-000000000001', 6); -- leadership
insert into public.entitlements (user_id, is_premium) values ('f0000000-0000-4000-8000-000000000002', true);

create function public.t_piece(p_slug text, p_title text, p_goal text, p_tier text, p_topics text[],
                               p_author text default 'Some Author') returns uuid
language plpgsql as $$
declare pid uuid;
begin
  insert into public.content_pieces (slug, title, hook, one_liner, application_section, source_type,
                                     source_title, source_author, est_minutes, tier, status)
  values (p_slug, p_title, 'Hook of ' || p_title, 'One-liner', 'Apply it', 'book', 'A Book', p_author,
          6, p_tier, 'draft') returning id into pid;
  insert into public.piece_goals (piece_id, goal_id, is_primary)
  select pid, id, true from public.goals where slug = p_goal;
  insert into public.piece_topics (piece_id, topic) select pid, unnest(p_topics);
  insert into public.key_insights (piece_id, position, heading, body) values
    (pid, 1, 'First insight', 'Body one'), (pid, 2, 'Second insight', 'Body two');
  insert into public.idea_cards (piece_id, position, title, body) values (pid, 1, 'Card', 'Card body');
  update public.content_pieces set status = 'published' where id = pid;
  return pid;
end;
$$;
create function public.t_as(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create function public.t_slugs(p jsonb) returns text language sql as $$
  select coalesce(string_agg(e->>'slug', ',' order by ord), '') from jsonb_array_elements(p) with ordinality x(e, ord);
$$;

select public.t_piece('lead-habits', 'Leading With Habits', 'leadership', 'free', '{habits,teams}');
select public.t_piece('tiny-habits', 'Tiny Habits That Stick', 'productivity', 'premium', '{routines}');
select public.t_piece('money-mind', 'The Money Mind', 'money-career', 'free', '{saving}', 'Habitual Writer');
select public.t_piece('calm-start', 'A Calm Start', 'mental-clarity', 'premium', '{mornings}');

select public.t_as('f0000000-0000-4000-8000-000000000001');

-- Discover
select is(jsonb_array_length(public.discover_pieces()->'pieces'), 4, 'Discover lists every published piece');
select is(public.discover_pieces()->'my_goals', '["leadership"]'::jsonb, '... with the user''s goals for ordering');
select is((select (e->>'locked')::boolean from jsonb_array_elements(public.discover_pieces()->'pieces') e
           where e->>'slug' = 'tiny-habits'), true, 'a Premium piece is locked for a free user');
select is((select (e->>'locked')::boolean from jsonb_array_elements(public.discover_pieces()->'pieces') e
           where e->>'slug' = 'lead-habits'), false, 'a free piece is not locked');

-- Search (FR-028): title, topic, source author, goal; prefix matching; ranking
select is(public.t_slugs(public.search_content('habits')->'results'), 'lead-habits,tiny-habits,money-mind',
  'search matches titles, topics and sources, ranked title first, source last');
select ok(public.t_slugs(public.search_content('habitual')->'results') = 'money-mind',
  'search matches the source author');
select is(public.t_slugs(public.search_content('leadership')->'results'), 'lead-habits', 'search matches goal tags');
select is(public.t_slugs(public.search_content('tin')->'results'), 'tiny-habits', 'a partly typed word matches as a prefix');
select is(public.t_slugs(public.search_content('habits', 'productivity')->'results'), 'tiny-habits',
  'the goal filter narrows results');
select is(public.t_slugs(public.search_content('', 'money-career')->'results'), 'money-mind',
  'a goal filter alone lists that goal');
select is(jsonb_array_length(public.search_content('zzzzqqq')->'results'), 0, 'no match returns no results');
select ok(jsonb_array_length(public.search_content('zzzzqqq')->'suggestions') > 0,
  '... and topic suggestions instead of a blank screen');
select lives_ok($$select public.search_content('(a & b) | !c '':* <-> "x')$$, 'search input cannot break the query');
select throws_ok($$select public.search_content('x', 'not-a-goal')$$, '22023', null, 'an unknown goal is rejected');

-- Premium preview (FR-029)
select is(public.get_reader_piece((select id from public.content_pieces where slug = 'tiny-habits'))
          - array['id','slug','title','hook','keyInsights','locked','source','goals','topics','difficulty',
                  'estMinutes','formats','tier','audio'],
          '{}'::jsonb, 'a locked piece returns only the preview fields');
select is(jsonb_array_length(public.get_reader_piece((select id from public.content_pieces where slug = 'tiny-habits'))->'keyInsights'),
  1, '... with just the first insight');

select public.t_as('f0000000-0000-4000-8000-000000000002');
select is((public.get_reader_piece((select id from public.content_pieces where slug = 'tiny-habits'))->>'locked')::boolean,
  false, 'a Premium user reads the full piece');

select * from finish();
rollback;
