-- T090: merging a guest (anonymous) user into an existing account (0015).
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

-- Guest G1 merges into an onboarded account A; guest G2 into a brand-new account N.
insert into auth.users (id, instance_id, aud, role, email, is_anonymous) values
  ('b1000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', null, true),
  ('b1000000-0000-4000-8000-0000000000aa', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.local', false),
  ('b1000000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', null, true),
  ('b1000000-0000-4000-8000-0000000000bb', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n@test.local', false);
update public.profiles set daily_minutes = 5, format = 'read', timezone = 'UTC'
  where user_id = 'b1000000-0000-4000-8000-0000000000a1';
update public.profiles set daily_minutes = 15, format = 'listen', timezone = 'Asia/Karachi'
  where user_id = 'b1000000-0000-4000-8000-0000000000aa';
update public.profiles set daily_minutes = 10, format = 'mix', timezone = 'Europe/Paris'
  where user_id = 'b1000000-0000-4000-8000-0000000000a2';
insert into public.profile_goals (user_id, goal_id) values
  ('b1000000-0000-4000-8000-0000000000a1', 1), ('b1000000-0000-4000-8000-0000000000aa', 6),
  ('b1000000-0000-4000-8000-0000000000a2', 3);

create temporary table t_p as
  select id, row_number() over (order by slug) as n from public.content_pieces where status = 'published';
create function public.t_piece(n int) returns uuid language sql as $$ select id from t_p where t_p.n = $1 $$;

-- Saves: one shared, one each. Collections: one each.
insert into public.saved_items (user_id, item_type, item_id, piece_id) values
  ('b1000000-0000-4000-8000-0000000000a1', 'piece', public.t_piece(1), public.t_piece(1)),
  ('b1000000-0000-4000-8000-0000000000a1', 'piece', public.t_piece(2), public.t_piece(2)),
  ('b1000000-0000-4000-8000-0000000000aa', 'piece', public.t_piece(1), public.t_piece(1)),
  ('b1000000-0000-4000-8000-0000000000aa', 'piece', public.t_piece(3), public.t_piece(3));
insert into public.collections (id, user_id, name) values
  ('b2000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-0000000000a1', 'Guest list'),
  ('b2000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-0000000000aa', 'Account list');
insert into public.collection_items (collection_id, saved_item_id)
select 'b2000000-0000-4000-8000-000000000001', id from public.saved_items
where user_id = 'b1000000-0000-4000-8000-0000000000a1';

-- Sessions: day 1 only the guest; day 2 both (account incomplete, guest complete);
-- day 3 both complete (the account keeps its own).
insert into public.daily_sessions (user_id, local_date, piece_id, session_type, completed_at,
                                   counts_for_streak, counted_local_date, minutes_credited) values
  ('b1000000-0000-4000-8000-0000000000a1', current_date - 3, public.t_piece(1), 'cards', now() - interval '3 days', true, current_date - 3, 5),
  ('b1000000-0000-4000-8000-0000000000a1', current_date - 2, public.t_piece(2), 'cards', now() - interval '2 days', true, current_date - 2, 5),
  ('b1000000-0000-4000-8000-0000000000aa', current_date - 2, public.t_piece(3), 'summary', null, null, null, null),
  ('b1000000-0000-4000-8000-0000000000a1', current_date - 1, public.t_piece(4), 'cards', now() - interval '1 day', true, current_date - 1, 5),
  ('b1000000-0000-4000-8000-0000000000aa', current_date - 1, public.t_piece(5), 'summary', now() - interval '1 day', true, current_date - 1, 8);

create function public.t_as(p_user text, p_anon boolean) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', p_anon)::text, true);
$$;
create temporary table t_tok (token text);

-- ---------------------------------------------------------------------------
select public.t_as('b1000000-0000-4000-8000-0000000000aa', false);
select throws_ok($$select public.create_merge_token()$$, '55000', null, 'only a guest session can create a merge token');

select public.t_as('b1000000-0000-4000-8000-0000000000a1', true);
insert into t_tok select public.create_merge_token();
select is(length((select token from t_tok)), 48, 'a guest gets a random one-time token');
select throws_ok($$select public.claim_merge((select token from t_tok))$$, '55000', null,
  'the token can''t be redeemed by a guest session');

select public.t_as('b1000000-0000-4000-8000-0000000000aa', false);
select throws_ok($$select public.claim_merge('not-a-token')$$, 'P0002', null, 'an unknown token is refused');
select is((public.claim_merge((select token from t_tok))->>'merged')::boolean, true, 'the account redeems the token');

select is((select count(*)::int from public.saved_items where user_id = 'b1000000-0000-4000-8000-0000000000aa'), 3,
  'saves are combined without duplicates');
select is((select array_agg(name order by name) from public.collections where user_id = 'b1000000-0000-4000-8000-0000000000aa'),
  array['Account list', 'Guest list'], 'the guest''s collection moves over next to the account''s');
select is((select count(*)::int from public.collection_items ci join public.collections c on c.id = ci.collection_id
           where c.user_id = 'b1000000-0000-4000-8000-0000000000aa' and c.name = 'Guest list'), 2,
  '... with its items pointing at the account''s saves');
select is((select piece_id from public.daily_sessions where user_id = 'b1000000-0000-4000-8000-0000000000aa'
           and local_date = current_date - 3), public.t_piece(1), 'a day only the guest had moves over');
select is((select piece_id from public.daily_sessions where user_id = 'b1000000-0000-4000-8000-0000000000aa'
           and local_date = current_date - 2), public.t_piece(2), 'on a shared day the completed session wins');
select is((select piece_id from public.daily_sessions where user_id = 'b1000000-0000-4000-8000-0000000000aa'
           and local_date = current_date - 1), public.t_piece(5), 'when both completed, the account keeps its own');
select is((select daily_minutes from public.profiles where user_id = 'b1000000-0000-4000-8000-0000000000aa'), 15::smallint,
  'an onboarded account keeps its own preferences');
select is((select array_agg(goal_id) from public.profile_goals where user_id = 'b1000000-0000-4000-8000-0000000000aa'),
  array[6::smallint], '... and goals');
select is((select current from public.streaks where user_id = 'b1000000-0000-4000-8000-0000000000aa'), 3,
  'the streak is recomputed from the combined history');
select is((select count(*)::int from auth.users where id = 'b1000000-0000-4000-8000-0000000000a1'), 0,
  'the guest user is deleted after the merge');
select throws_ok($$select public.claim_merge((select token from t_tok))$$, 'P0002', null, 'a token works only once');

-- A brand-new account takes the guest's onboarding answers
select public.t_as('b1000000-0000-4000-8000-0000000000a2', true);
delete from t_tok;
insert into t_tok select public.create_merge_token();
select public.t_as('b1000000-0000-4000-8000-0000000000bb', false);
select public.claim_merge((select token from t_tok));
select is((select format || '/' || timezone from public.profiles where user_id = 'b1000000-0000-4000-8000-0000000000bb'),
  'mix/Europe/Paris', 'an account that never onboarded takes the guest''s preferences');

select * from finish();
rollback;
