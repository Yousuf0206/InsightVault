-- T033: can_publish / publish_errors, review workflow and scheduled publishing.
-- FR-012..FR-015, FR-017, Principle II/III. Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
-- Status rules are a deferred constraint trigger; fire them per statement inside this test.
set constraints all immediate;

select plan(44);

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email) values
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'writer@t.local'),
  ('a0000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'reviewer@t.local'),
  ('a0000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'reviewer2@t.local');
insert into public.editors (user_id, role) values
  ('a0000000-0000-4000-8000-000000000001', 'writer'),
  ('a0000000-0000-4000-8000-000000000002', 'reviewer'),
  ('a0000000-0000-4000-8000-000000000003', 'reviewer');

create function public.t_words(n int) returns text language sql as $$
  select string_agg('word', ' ') from generate_series(1, n);
$$;

-- A template-valid piece (no review yet), authored by p_author.
create function public.t_piece(p_slug text, p_author uuid, p_ai boolean default false) returns uuid
language plpgsql as $$
declare pid uuid;
begin
  insert into public.content_pieces (slug, title, hook, application_section, one_liner, source_type,
    source_title, source_author, difficulty, est_minutes, formats, tier, ai_assisted, author_id)
  values (p_slug, 'T ' || p_slug, 'Hook', 'Do this', 'One-liner', 'book', 'Book', 'Author',
    'beginner', 8, '{text}', 'free', p_ai, p_author)
  returning id into pid;
  insert into public.key_insights (piece_id, position, heading, body)
    select pid, i, 'H' || i, 'B' || i from generate_series(1, 4) i;
  insert into public.idea_cards (piece_id, position, title, body)
    select pid, i, 'C' || i, public.t_words(45) from generate_series(1, 5) i;
  insert into public.quiz_questions (piece_id, position, prompt, options, correct_index, explanation)
    select pid, i, 'Q' || i, '["a","b","c"]', 0, 'Because' from generate_series(1, 3) i;
  insert into public.flashcard_points (piece_id, position, front, back)
    select pid, i, 'F' || i, 'B' || i from generate_series(1, 5) i;
  insert into public.piece_goals (piece_id, goal_id, is_primary) values (pid, 1, true);
  return pid;
end;
$$;

create function public.t_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

create function public.t_paths(p_piece uuid) returns text[] language sql as $$
  select coalesce(array_agg(path order by path), '{}') from public.publish_errors(p_piece, false);
$$;

create function public.t_version(p_piece uuid) returns timestamptz language sql as $$
  select content_updated_at from public.content_pieces where id = p_piece;
$$;

create function public.t_full_checklist() returns jsonb language sql as $$
  select '{"substance":{"non_obvious_insights":true,"no_filler":true,"quiz_tests_application":true},
           "ai_assisted":{"facts_verified":true,"wording_original":true,"no_disputed_claims_as_fact":true}}'::jsonb;
$$;

-- ---------------------------------------------------------------------------
-- Template rules (FR-012, FR-013)
-- ---------------------------------------------------------------------------
select is(public.t_paths(public.t_piece('valid', 'a0000000-0000-4000-8000-000000000001')), '{}',
  'a complete piece has no template errors');

select ok(not public.can_publish((select id from public.content_pieces where slug = 'valid')),
  'a complete piece without review cannot be published');

select ok('review' = any (select path from public.publish_errors(
  (select id from public.content_pieces where slug = 'valid'))), 'missing review is reported as review');

do $$ declare pid uuid := public.t_piece('card-short', null);
begin update public.idea_cards set body = public.t_words(39) where piece_id = pid and position = 3; end $$;
select ok('ideaCards.2.body' = any (public.t_paths((select id from public.content_pieces where slug = 'card-short'))),
  'a 39-word idea card is flagged at its index');

do $$ declare pid uuid := public.t_piece('card-long', null);
begin update public.idea_cards set body = public.t_words(61) where piece_id = pid and position = 1; end $$;
select ok('ideaCards.0.body' = any (public.t_paths((select id from public.content_pieces where slug = 'card-long'))),
  'a 61-word idea card is flagged');

do $$ declare pid uuid := public.t_piece('card-edges', null);
begin
  update public.idea_cards set body = E'  ' || public.t_words(20) || E'\n\n' || public.t_words(20) || E'\t'
  where piece_id = pid and position = 1;
  update public.idea_cards set body = public.t_words(60) where piece_id = pid and position = 2;
end $$;
select is(public.t_paths((select id from public.content_pieces where slug = 'card-edges')), '{}',
  'exactly 40 words across newlines/tabs and exactly 60 words are valid');

do $$ declare pid uuid := public.t_piece('cards-few', null);
begin delete from public.idea_cards where piece_id = pid and position = 5; end $$;
select ok('ideaCards' = any (public.t_paths((select id from public.content_pieces where slug = 'cards-few'))),
  'four idea cards are rejected');

do $$ declare pid uuid := public.t_piece('insights-many', null);
begin
  insert into public.key_insights (piece_id, position, heading, body)
    select pid, i, 'H', 'B' from generate_series(5, 8) i;
end $$;
select ok('keyInsights' = any (public.t_paths((select id from public.content_pieces where slug = 'insights-many'))),
  'eight key insights are rejected');

do $$ declare pid uuid := public.t_piece('insights-few', null);
begin delete from public.key_insights where piece_id = pid and position = 4; end $$;
select ok('keyInsights' = any (public.t_paths((select id from public.content_pieces where slug = 'insights-few'))),
  'three key insights are rejected');

do $$ declare pid uuid := public.t_piece('quiz-few', null);
begin delete from public.quiz_questions where piece_id = pid and position = 3; end $$;
select ok('quizQuestions' = any (public.t_paths((select id from public.content_pieces where slug = 'quiz-few'))),
  'two quiz questions are rejected');

do $$ declare pid uuid := public.t_piece('quiz-bad', null);
begin
  update public.quiz_questions set options = '["a","b"]' where piece_id = pid and position = 1;
  update public.quiz_questions set correct_index = 3 where piece_id = pid and position = 2;
  update public.quiz_questions set explanation = ' ' where piece_id = pid and position = 3;
end $$;
select is(public.t_paths((select id from public.content_pieces where slug = 'quiz-bad')),
  array['quizQuestions.0.options', 'quizQuestions.1.correctIndex', 'quizQuestions.2.explanation'],
  'bad options, answer index and missing explanation are each flagged');

do $$ declare pid uuid := public.t_piece('flash-few', null);
begin delete from public.flashcard_points where piece_id = pid and position = 5; end $$;
select ok('flashcardPoints' = any (public.t_paths((select id from public.content_pieces where slug = 'flash-few'))),
  'four flashcard points are rejected');

do $$ declare pid uuid := public.t_piece('text-missing', null);
begin update public.content_pieces set hook = '', application_section = ' ', one_liner = '' where id = pid; end $$;
select is(public.t_paths((select id from public.content_pieces where slug = 'text-missing')),
  array['applicationSection', 'hook', 'oneLiner'], 'hook, application section and one-liner are required');

do $$ declare pid uuid := public.t_piece('no-source', null);
begin update public.content_pieces set source_title = null, source_author = ' ' where id = pid; end $$;
select is(public.t_paths((select id from public.content_pieces where slug = 'no-source')),
  array['source.author', 'source.title'], 'a book source needs title and author');

do $$ declare pid uuid := public.t_piece('original-source', null);
begin update public.content_pieces set source_type = 'original', source_title = null, source_author = null where id = pid; end $$;
select is(public.t_paths((select id from public.content_pieces where slug = 'original-source')), '{}',
  'original analysis needs no book reference');

do $$ declare pid uuid := public.t_piece('no-primary', null);
begin update public.piece_goals set is_primary = false where piece_id = pid; end $$;
select ok('goals' = any (public.t_paths((select id from public.content_pieces where slug = 'no-primary'))),
  'a piece needs a primary goal');

do $$ declare pid uuid := public.t_piece('no-goals', null);
begin delete from public.piece_goals where piece_id = pid; end $$;
select ok('goals' = any (public.t_paths((select id from public.content_pieces where slug = 'no-goals'))),
  'a piece needs at least one goal');

do $$ declare pid uuid := public.t_piece('no-meta', null);
begin update public.content_pieces set est_minutes = null, difficulty = null, formats = '{}' where id = pid; end $$;
select is(public.t_paths((select id from public.content_pieces where slug = 'no-meta')),
  array['difficulty', 'estMinutes', 'formats'], 'difficulty, estimated reading time and formats are required');

do $$ declare pid uuid := public.t_piece('audio-missing', null);
begin update public.content_pieces set formats = '{text,audio}' where id = pid; end $$;
select ok('formats' = any (public.t_paths((select id from public.content_pieces where slug = 'audio-missing'))),
  'audio format without an audio file is rejected');

insert into public.audio_assets (piece_id, storage_path, duration_sec, narrator_type)
  select id, 'audio/x.m4a', 300, 'human' from public.content_pieces where slug = 'audio-missing';
select is(public.t_paths((select id from public.content_pieces where slug = 'audio-missing')), '{}',
  'audio format with an audio file is valid');

-- ---------------------------------------------------------------------------
-- Status rules
-- ---------------------------------------------------------------------------
select throws_ok(
  $$update public.content_pieces set status = 'published' where slug = 'valid'$$,
  '23514', null, 'publishing without approval is blocked even by a direct update');
select throws_ok(
  $$update public.content_pieces set status = 'in_review' where slug = 'card-short'$$,
  '23514', null, 'an invalid piece cannot be submitted for review');
select lives_ok(
  $$update public.content_pieces set status = 'in_review' where slug = 'valid'$$,
  'a valid piece can be submitted for review');

-- ---------------------------------------------------------------------------
-- Review (FR-014, FR-015)
-- ---------------------------------------------------------------------------
select public.t_as('a0000000-0000-4000-8000-000000000001');
select throws_ok(
  $$select public.submit_review((select id from public.content_pieces where slug = 'valid'),
      public.t_version((select id from public.content_pieces where slug = 'valid')), public.t_full_checklist(), true)$$,
  '42501', null, 'a writer cannot approve');

-- A reviewer who authored a piece cannot approve it.
select public.t_piece('own-piece', 'a0000000-0000-4000-8000-000000000002');
update public.content_pieces set status = 'in_review' where slug = 'own-piece';
select public.t_as('a0000000-0000-4000-8000-000000000002');
select throws_ok(
  $$select public.submit_review((select id from public.content_pieces where slug = 'own-piece'),
      public.t_version((select id from public.content_pieces where slug = 'own-piece')), public.t_full_checklist(), true)$$,
  '42501', null, 'the author cannot approve their own piece');

select throws_ok(
  $$select public.submit_review((select id from public.content_pieces where slug = 'valid'),
      public.t_version((select id from public.content_pieces where slug = 'valid')),
      '{"substance":{"non_obvious_insights":true,"no_filler":true}}', true)$$,
  '23514', null, 'approval needs every substance checklist item');

select throws_ok(
  $$select public.submit_review((select id from public.content_pieces where slug = 'valid'),
      now() - interval '1 day', public.t_full_checklist(), true)$$,
  '40001', null, 'approving a version the reviewer did not see is refused');

select lives_ok(
  $$select public.submit_review((select id from public.content_pieces where slug = 'valid'),
      public.t_version((select id from public.content_pieces where slug = 'valid')), public.t_full_checklist(), true)$$,
  'a second editor can approve');
select is((select status from public.content_pieces where slug = 'valid'), 'approved', 'approval sets status approved');
select ok(public.can_publish((select id from public.content_pieces where slug = 'valid')),
  'an approved current version can be published');

-- AI-assisted pieces need the extra checks (FR-015)
select public.t_piece('ai-piece', 'a0000000-0000-4000-8000-000000000001', true);
update public.content_pieces set status = 'in_review' where slug = 'ai-piece';
select throws_ok(
  $$select public.submit_review((select id from public.content_pieces where slug = 'ai-piece'),
      public.t_version((select id from public.content_pieces where slug = 'ai-piece')),
      '{"substance":{"non_obvious_insights":true,"no_filler":true,"quiz_tests_application":true}}', true)$$,
  '23514', null, 'AI-assisted approval needs the accuracy and originality checks');
select lives_ok(
  $$select public.submit_review((select id from public.content_pieces where slug = 'ai-piece'),
      public.t_version((select id from public.content_pieces where slug = 'ai-piece')), public.t_full_checklist(), true)$$,
  'AI-assisted piece approves with all checks');

-- Requesting changes returns the piece to draft and notifies the author.
select public.t_piece('needs-work', 'a0000000-0000-4000-8000-000000000001');
update public.content_pieces set status = 'in_review' where slug = 'needs-work';
select public.submit_review((select id from public.content_pieces where slug = 'needs-work'),
  public.t_version((select id from public.content_pieces where slug = 'needs-work')), '{}', false, 'Add sources');
select is((select status from public.content_pieces where slug = 'needs-work'), 'draft',
  'requesting changes returns the piece to draft');
select is((select count(*)::int from public.cms_notifications n join public.content_pieces p on p.id = n.piece_id
           where p.slug = 'needs-work' and n.user_id = 'a0000000-0000-4000-8000-000000000001'), 1,
  'the author is notified of requested changes');

-- A review row forged with reviewer = author never counts (defence in depth for FR-014).
select public.t_piece('forged', 'a0000000-0000-4000-8000-000000000002');
insert into public.content_reviews (id, piece_id, reviewer_id, piece_updated_at, checklist, approved_at)
  select 'b0000000-0000-4000-8000-000000000001', id, author_id, content_updated_at, public.t_full_checklist(), now()
  from public.content_pieces where slug = 'forged';
update public.content_pieces set current_review_id = 'b0000000-0000-4000-8000-000000000001' where slug = 'forged';
select ok('The reviewer must not be the author' = any (select message from public.publish_errors(
  (select id from public.content_pieces where slug = 'forged'))), 'a self-approval is rejected at publish time');

-- ---------------------------------------------------------------------------
-- Edits after approval and on published pieces
-- ---------------------------------------------------------------------------
update public.content_pieces set hook = 'A changed hook' where slug = 'ai-piece';
select is((select status from public.content_pieces where slug = 'ai-piece'), 'draft',
  'editing an approved piece returns it to draft');
select ok('Content changed after approval; it needs to be reviewed again' = any (
  select message from public.publish_errors((select id from public.content_pieces where slug = 'ai-piece'))),
  'an edit after approval invalidates the approval');

update public.content_pieces set status = 'published' where slug = 'valid';
select isnt((select published_at from public.content_pieces where slug = 'valid'), null,
  'publishing sets published_at');
select throws_ok(
  $$update public.idea_cards set title = 'Edited' where position = 1
      and piece_id = (select id from public.content_pieces where slug = 'valid')$$,
  '55000', null, 'content of a published piece cannot be edited');

-- ---------------------------------------------------------------------------
-- Scheduled publishing (FR-017)
-- ---------------------------------------------------------------------------
select public.t_piece('sched-ok', 'a0000000-0000-4000-8000-000000000001');
select public.t_piece('sched-bad', 'a0000000-0000-4000-8000-000000000001');
update public.content_pieces set status = 'in_review' where slug in ('sched-ok', 'sched-bad');
select public.submit_review(id, content_updated_at, public.t_full_checklist(), true)
  from public.content_pieces where slug in ('sched-ok', 'sched-bad');
update public.content_pieces set status = 'scheduled', publish_at = now() + interval '1 hour'
  where slug in ('sched-ok', 'sched-bad');
-- Edit one into an invalid state while it waits (it stays scheduled).
update public.idea_cards set body = 'too short' where position = 1
  and piece_id = (select id from public.content_pieces where slug = 'sched-bad');
select is((select status from public.content_pieces where slug = 'sched-bad'), 'scheduled',
  'editing a scheduled piece keeps it scheduled until publish time');

update public.content_pieces set publish_at = now() - interval '1 minute' where slug in ('sched-ok', 'sched-bad');
select is(public.publish_due_pieces(), 1, 'the job publishes only the piece that still passes');
select is((select status from public.content_pieces where slug = 'sched-ok'), 'published',
  'a valid scheduled piece is published at publish_at');
select is((select status from public.content_pieces where slug = 'sched-bad'), 'draft',
  'an invalid scheduled piece stays unpublished');
select is((select count(*)::int from public.cms_notifications n join public.content_pieces p on p.id = n.piece_id
           where p.slug = 'sched-bad'), 1, 'the author is notified when a scheduled piece fails');

select * from finish();
rollback;
