-- T032 (+ DB side of T029, T034, T035): publish validation and the content workflow.
--
-- publish_errors(piece) mirrors packages/shared/src/content-schema.ts. Error paths use the same
-- dotted form as zod issue paths (e.g. 'ideaCards.2.body') so the CMS can highlight fields.
-- Keep both in sync.
--
-- Status rules (enforced by trigger, whoever writes):
--   -> in_review              template must be valid (review not required yet)
--   -> approved / scheduled /
--      published              can_publish: template valid + approving review of the current
--                             version by a reviewer who is not the author (FR-013..FR-015)
--   -> draft / unpublished    always allowed
-- Editing content of a published piece is blocked: unpublish first, so every live version has
-- been reviewed (Principle II). Editing an approved piece returns it to draft. Editing a scheduled
-- piece keeps it scheduled; it is re-checked at publish_at (FR-017).

-- ---------------------------------------------------------------------------
-- Role lookup for any user (security definer: writers can't read other editors' rows)
-- ---------------------------------------------------------------------------
create function public.user_has_editor_role(p_user_id uuid, roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.editors where user_id = p_user_id and role = any (roles));
$$;
revoke execute on function public.user_has_editor_role(uuid, text[]) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Validation
-- ---------------------------------------------------------------------------
create function public.publish_errors(p_piece_id uuid, p_include_review boolean default true)
returns table (path text, message text)
language plpgsql stable security definer set search_path = '' as $$
declare
  p public.content_pieces%rowtype;
  r public.content_reviews%rowtype;
  n int;
begin
  -- Editors, or server jobs with no end-user session (pg_cron, service role).
  if (select auth.uid()) is not null and not public.is_editor() then
    raise exception 'Editors only' using errcode = '42501';
  end if;

  select * into p from public.content_pieces where id = p_piece_id;
  if not found then
    raise exception 'Content piece % not found', p_piece_id using errcode = 'P0002';
  end if;

  if btrim(p.title) = '' then return query select 'title', 'Title is required'; end if;
  if btrim(p.hook) = '' then return query select 'hook', 'Hook is required'; end if;
  if btrim(p.application_section) = '' then
    return query select 'applicationSection', 'What You Can Do Differently is required';
  end if;
  if btrim(p.one_liner) = '' then return query select 'oneLiner', 'One-liner takeaway is required'; end if;

  -- Key insights: 4–7
  select count(*) into n from public.key_insights where piece_id = p.id;
  if n not between 4 and 7 then return query select 'keyInsights', 'Key insights: 4–7 required'; end if;
  return query
    select format('keyInsights.%s.%s', k.i, k.f), k.msg from (
      select row_number() over (order by position) - 1 as i, heading, body from public.key_insights
      where piece_id = p.id
    ) x
    cross join lateral (values
      (x.i, 'heading', 'Heading is required', btrim(x.heading) = ''),
      (x.i, 'body', 'Body is required', btrim(x.body) = '')
    ) k(i, f, msg, bad)
    where k.bad;

  -- Idea cards: 5–7, each 40–60 words
  select count(*) into n from public.idea_cards where piece_id = p.id;
  if n not between 5 and 7 then return query select 'ideaCards', 'Idea cards: 5–7 required'; end if;
  return query
    select format('ideaCards.%s.title', x.i), 'Title is required' from (
      select row_number() over (order by position) - 1 as i, title from public.idea_cards where piece_id = p.id
    ) x where btrim(x.title) = '';
  return query
    select format('ideaCards.%s.body', x.i), 'Idea card must be 40–60 words' from (
      select row_number() over (order by position) - 1 as i, word_count from public.idea_cards where piece_id = p.id
    ) x where x.word_count not between 40 and 60;

  -- Quiz: 3–5 questions, 3–4 non-empty options, valid answer, explanation
  select count(*) into n from public.quiz_questions where piece_id = p.id;
  if n not between 3 and 5 then return query select 'quizQuestions', 'Quiz questions: 3–5 required'; end if;
  return query
    select format('quizQuestions.%s.%s', q.i, q.f), q.msg from (
      select row_number() over (order by position) - 1 as i, prompt, options, correct_index, explanation
      from public.quiz_questions where piece_id = p.id
    ) x
    cross join lateral (values
      (x.i, 'prompt', 'Question is required', btrim(x.prompt) = ''),
      (x.i, 'options', 'Options: 3–4 required', jsonb_array_length(x.options) not between 3 and 4),
      (x.i, 'options', 'Option is required',
        exists (select 1 from jsonb_array_elements(x.options) o
                where jsonb_typeof(o) <> 'string' or btrim(o #>> '{}') = '')),
      (x.i, 'correctIndex', 'Correct answer must be one of the options',
        x.correct_index >= jsonb_array_length(x.options)),
      (x.i, 'explanation', 'Explanation is required', btrim(x.explanation) = '')
    ) q(i, f, msg, bad)
    where q.bad;

  -- Flashcards: 5–10
  select count(*) into n from public.flashcard_points where piece_id = p.id;
  if n not between 5 and 10 then
    return query select 'flashcardPoints', 'Flashcard points: 5–10 required';
  end if;
  return query
    select format('flashcardPoints.%s.%s', k.i, k.f), k.msg from (
      select row_number() over (order by position) - 1 as i, front, back from public.flashcard_points
      where piece_id = p.id
    ) x
    cross join lateral (values
      (x.i, 'front', 'Front is required', btrim(x.front) = ''),
      (x.i, 'back', 'Back is required', btrim(x.back) = '')
    ) k(i, f, msg, bad)
    where k.bad;

  -- Source (FR-013, FR-016)
  if p.source_type = 'book' then
    if coalesce(btrim(p.source_title), '') = '' then
      return query select 'source.title', 'Book title is required';
    end if;
    if coalesce(btrim(p.source_author), '') = '' then
      return query select 'source.author', 'Author is required';
    end if;
  end if;

  -- Goals: at least one, exactly one primary (the unique index prevents more than one)
  if not exists (select 1 from public.piece_goals where piece_id = p.id) then
    return query select 'goals', 'At least one goal is required';
  elsif not exists (select 1 from public.piece_goals where piece_id = p.id and is_primary) then
    return query select 'goals', 'Exactly one goal must be primary';
  end if;

  -- Metadata
  if p.difficulty is null then return query select 'difficulty', 'Difficulty is required'; end if;
  if p.est_minutes is null then
    return query select 'estMinutes', 'Estimated reading time is required';
  end if;
  if cardinality(p.formats) = 0 then return query select 'formats', 'At least one format is required'; end if;
  if 'audio' = any (p.formats)
     and not exists (select 1 from public.audio_assets where piece_id = p.id) then
    return query select 'formats', 'Audio format needs an uploaded audio file';
  end if;

  if not p_include_review then return; end if;

  -- Review (FR-014, FR-015)
  select * into r from public.content_reviews where id = p.current_review_id;
  if not found or r.approved_at is null then
    return query select 'review', 'Needs approval from a second editor';
    return;
  end if;
  if r.piece_id <> p.id then
    return query select 'review', 'Approval belongs to another piece';
    return;
  end if;
  if r.piece_updated_at is distinct from p.content_updated_at then
    return query select 'review', 'Content changed after approval; it needs to be reviewed again';
  end if;
  if r.reviewer_id = p.author_id then
    return query select 'review', 'The reviewer must not be the author';
  end if;
  if not public.user_has_editor_role(r.reviewer_id, array['reviewer', 'admin']) then
    return query select 'review', 'Approver is not a reviewer';
  end if;
  if not public.review_checklist_complete(r.checklist, p.ai_assisted) then
    return query select 'review', 'Review checklist is incomplete';
  end if;
end;
$$;

-- Substance checks for every piece (Principle II); accuracy/originality checks for AI-assisted
-- pieces (FR-015, Principle III). Keys match REVIEW_CHECKLIST in packages/shared.
create function public.review_checklist_complete(checklist jsonb, ai_assisted boolean) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce((checklist #>> '{substance,non_obvious_insights}')::boolean, false)
     and coalesce((checklist #>> '{substance,no_filler}')::boolean, false)
     and coalesce((checklist #>> '{substance,quiz_tests_application}')::boolean, false)
     and (not ai_assisted or (
           coalesce((checklist #>> '{ai_assisted,facts_verified}')::boolean, false)
       and coalesce((checklist #>> '{ai_assisted,wording_original}')::boolean, false)
       and coalesce((checklist #>> '{ai_assisted,no_disputed_claims_as_fact}')::boolean, false)));
$$;

create function public.can_publish(p_piece_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.publish_errors(p_piece_id, true));
$$;

revoke execute on function public.publish_errors(uuid, boolean), public.can_publish(uuid)
  from public, anon;
grant execute on function public.publish_errors(uuid, boolean), public.can_publish(uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Status rules and the editing lock
-- ---------------------------------------------------------------------------

-- Extends 0002's touch trigger: lock published content, demote approved pieces on edit.
create or replace function public.content_pieces_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  if (new.slug, new.title, new.hook, new.application_section, new.one_liner, new.source_type,
      new.source_title, new.source_author, new.difficulty, new.est_minutes, new.formats, new.tier,
      new.ai_assisted)
     is distinct from
     (old.slug, old.title, old.hook, old.application_section, old.one_liner, old.source_type,
      old.source_title, old.source_author, old.difficulty, old.est_minutes, old.formats, old.tier,
      old.ai_assisted) then
    new.content_updated_at := clock_timestamp();
  end if;

  if new.content_updated_at is distinct from old.content_updated_at then
    if old.status = 'published' then
      raise exception 'Published content cannot be edited. Unpublish it first.'
        using errcode = '55000';
    end if;
    if old.status = 'approved' and new.status = 'approved' then
      new.status := 'draft';
    end if;
  end if;

  if new.status = 'published' and old.status is distinct from 'published' then
    new.published_at := now();
  end if;
  return new;
end;
$$;

create function public.enforce_content_status() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  err record;
begin
  if tg_op = 'UPDATE' and new.status = old.status then
    return null;
  end if;

  if new.status = 'in_review' then
    select * into err from public.publish_errors(new.id, false) limit 1;
    if found then
      raise exception 'Cannot submit for review: % (%)', err.message, err.path using errcode = '23514';
    end if;
  elsif new.status in ('approved', 'scheduled', 'published') then
    select * into err from public.publish_errors(new.id, true) limit 1;
    if found then
      raise exception 'Cannot set status %: % (%)', new.status, err.message, err.path
        using errcode = '23514';
    end if;
  end if;
  return null;
end;
$$;

-- AFTER + deferrable so it sees child rows written in the same transaction.
create constraint trigger content_pieces_status_rules
after insert or update of status on public.content_pieces
deferrable initially deferred
for each row execute function public.enforce_content_status();

-- ---------------------------------------------------------------------------
-- CMS notifications (FR-017: tell the editor when a scheduled piece did not publish)
-- ---------------------------------------------------------------------------
create table public.cms_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  piece_id uuid references public.content_pieces (id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index cms_notifications_user_idx on public.cms_notifications (user_id, created_at desc);

alter table public.cms_notifications enable row level security;
create policy cms_notifications_own_read on public.cms_notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy cms_notifications_own_update on public.cms_notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Review (T034)
-- ---------------------------------------------------------------------------

-- p_expected_version: the content_updated_at the reviewer was shown, so an edit made while they
-- were reviewing can't be approved unseen.
create function public.submit_review(
  p_piece_id uuid,
  p_expected_version timestamptz,
  p_checklist jsonb,
  p_approve boolean,
  p_notes text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  p public.content_pieces%rowtype;
  rid uuid;
begin
  if not public.user_has_editor_role(uid, array['reviewer', 'admin']) then
    raise exception 'Only reviewers can review content' using errcode = '42501';
  end if;

  select * into p from public.content_pieces where id = p_piece_id for update;
  if not found then
    raise exception 'Content piece % not found', p_piece_id using errcode = 'P0002';
  end if;
  if p.status <> 'in_review' then
    raise exception 'Only pieces in review can be reviewed (status is %)', p.status using errcode = '55000';
  end if;
  if p.author_id = uid then
    raise exception 'You cannot review your own piece' using errcode = '42501';
  end if;
  if p.content_updated_at is distinct from p_expected_version then
    raise exception 'The piece changed while you were reviewing. Reload and review again.'
      using errcode = '40001';
  end if;
  if p_approve and not public.review_checklist_complete(p_checklist, p.ai_assisted) then
    raise exception 'Complete every checklist item before approving' using errcode = '23514';
  end if;

  insert into public.content_reviews (piece_id, reviewer_id, piece_updated_at, checklist, approved_at, notes)
  values (p.id, uid, p.content_updated_at, coalesce(p_checklist, '{}'::jsonb),
          case when p_approve then now() end, p_notes)
  returning id into rid;

  if p_approve then
    update public.content_pieces set current_review_id = rid, status = 'approved' where id = p.id;
  else
    update public.content_pieces set status = 'draft' where id = p.id;
    if p.author_id is not null then
      insert into public.cms_notifications (user_id, piece_id, message)
      values (p.author_id, p.id, format('Changes requested on "%s"', p.title));
    end if;
  end if;
  return rid;
end;
$$;

revoke execute on function public.submit_review(uuid, timestamptz, jsonb, boolean, text) from public, anon;
grant execute on function public.submit_review(uuid, timestamptz, jsonb, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Scheduled publishing (T035, FR-017)
-- ---------------------------------------------------------------------------
create function public.publish_due_pieces() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  p record;
  published int := 0;
begin
  for p in
    select id, title, author_id from public.content_pieces
    where status = 'scheduled' and publish_at <= now()
    for update skip locked
  loop
    if public.can_publish(p.id) then
      update public.content_pieces set status = 'published' where id = p.id;
      published := published + 1;
    else
      update public.content_pieces set status = 'draft' where id = p.id;
      if p.author_id is not null then
        insert into public.cms_notifications (user_id, piece_id, message)
        values (p.author_id, p.id, format(
          '"%s" was not published at its scheduled time because it no longer passes validation or approval.',
          p.title));
      end if;
    end if;
  end loop;
  return published;
end;
$$;
revoke execute on function public.publish_due_pieces() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('publish-scheduled-pieces', '* * * * *', 'select public.publish_due_pieces()');
