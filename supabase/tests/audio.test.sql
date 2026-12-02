-- T081–T085 server side (0014): audio access (FR-033), Storage signing policy, saved position.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

update public.content_pieces set status = 'unpublished' where status = 'published';

insert into auth.users (id, instance_id, aud, role, is_anonymous) values
  ('a1000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true),
  ('a1000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true);
update public.profiles set daily_minutes = 10, format = 'listen', timezone = 'UTC'
  where user_id::text like 'a1000000-%';
insert into public.entitlements (user_id, is_premium) values ('a1000000-0000-4000-8000-000000000002', true);

insert into public.content_pieces (id, slug, title, status) values
  ('a2000000-0000-4000-8000-000000000001', 'au-today', 'Today piece', 'draft'),
  ('a2000000-0000-4000-8000-000000000002', 'au-other', 'Other piece', 'draft'),
  ('a2000000-0000-4000-8000-000000000003', 'au-silent', 'No audio', 'draft');
insert into public.audio_assets (piece_id, storage_path, duration_sec, narrator_type) values
  ('a2000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001/a.mp3', 300, 'human'),
  ('a2000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000002/b.mp3', 420, 'premium_ai');
update public.content_pieces set status = 'published' where slug like 'au-%';

insert into public.daily_sessions (user_id, local_date, piece_id, session_type) values
  ('a1000000-0000-4000-8000-000000000001', (now() at time zone 'UTC')::date, 'a2000000-0000-4000-8000-000000000001', 'summary'),
  ('a1000000-0000-4000-8000-000000000001', (now() at time zone 'UTC')::date - 1, 'a2000000-0000-4000-8000-000000000002', 'summary');

insert into storage.objects (bucket_id, name) values
  ('audio', 'a2000000-0000-4000-8000-000000000001/a.mp3'),
  ('audio', 'a2000000-0000-4000-8000-000000000002/b.mp3'),
  ('audio', 'not-a-piece/x.mp3');

create function public.t_as(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

-- Free user
select public.t_as('a1000000-0000-4000-8000-000000000001');
select is((public.get_audio('a2000000-0000-4000-8000-000000000001')->>'allowed')::boolean, true,
  'a free user can play today''s session piece');
select is(public.get_audio('a2000000-0000-4000-8000-000000000001')#>>'{audio,duration_sec}', '300', '... with its duration');
select is((public.get_audio('a2000000-0000-4000-8000-000000000002')->>'allowed')::boolean, false,
  'yesterday''s piece is not playable for a free user (FR-033)');
select is(public.get_audio('a2000000-0000-4000-8000-000000000002')->>'reason', 'premium', '... and the reason is Premium');
select is(public.get_audio('a2000000-0000-4000-8000-000000000002')->'audio', 'null'::jsonb, '... with no file path');
select is(public.get_audio('a2000000-0000-4000-8000-000000000003')->>'reason', 'unavailable', 'a piece without audio says so');

set local role authenticated;
select is((select array_agg(name order by name) from storage.objects where bucket_id = 'audio'),
  array['a2000000-0000-4000-8000-000000000001/a.mp3'],
  'Storage lets a free user sign only today''s audio file');
reset role;

-- Position (FR-031)
select is(public.save_audio_position('a2000000-0000-4000-8000-000000000001', 95)->>'ok', 'true', 'the position is saved');
select is((public.get_audio('a2000000-0000-4000-8000-000000000001')->>'position_sec')::int, 95, '... and restored');
select is(public.save_audio_position('a2000000-0000-4000-8000-000000000002', 10)->>'ok', 'false',
  'no position is saved for audio the user cannot play');
select throws_ok($$select public.save_audio_position('a2000000-0000-4000-8000-000000000001', -1)$$, '22023', null,
  'a negative position is rejected');

-- Premium user
select public.t_as('a1000000-0000-4000-8000-000000000002');
select is((public.get_audio('a2000000-0000-4000-8000-000000000002')->>'allowed')::boolean, true, 'Premium plays every piece');
set local role authenticated;
select is((select count(*)::int from storage.objects where bucket_id = 'audio'), 2,
  'Storage lets Premium sign every piece''s audio, but never files outside the path convention');
reset role;

select * from finish();
rollback;
