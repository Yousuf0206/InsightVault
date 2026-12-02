-- T014: content tables (plan.md Data model, FR-012..FR-018).
--
-- Versioning: `content_pieces.content_updated_at` changes whenever the piece's content changes
-- (its own content columns or any child row). A review approves the version it saw
-- (`content_reviews.piece_updated_at`), so any later edit invalidates the approval (FR-014).
-- Workflow columns (status, current_review_id, publish_at, published_at) do NOT bump it.

create table public.content_pieces (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  hook text not null default '',
  application_section text not null default '',
  one_liner text not null default '',
  source_type text not null default 'book' check (source_type in ('book', 'original')),
  source_title text,
  source_author text,
  difficulty text check (difficulty in ('beginner', 'intermediate', 'advanced')),
  est_minutes smallint check (est_minutes > 0),
  formats text[] not null default '{text}' check (formats <@ array['text', 'audio']),
  tier text not null default 'free' check (tier in ('free', 'premium')),
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'approved', 'scheduled', 'published', 'unpublished')),
  ai_assisted boolean not null default false,
  author_id uuid references auth.users (id) on delete set null,
  current_review_id uuid,
  publish_at timestamptz,
  published_at timestamptz,
  search_vector tsvector,
  content_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'scheduled' or publish_at is not null)
);

create index content_pieces_status_idx on public.content_pieces (status);
create index content_pieces_publish_at_idx on public.content_pieces (publish_at) where status = 'scheduled';

create table public.content_reviews (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid not null references public.content_pieces (id) on delete cascade,
  reviewer_id uuid not null references auth.users (id),
  -- The piece's content_updated_at at review time: the version this review covers.
  piece_updated_at timestamptz not null,
  -- { "substance": { "non_obvious_insights": true, "no_filler": true, "quiz_tests_application": true },
  --   "ai_assisted": { "facts_verified": true, "wording_original": true, "no_disputed_claims_as_fact": true } }
  checklist jsonb not null default '{}'::jsonb,
  approved_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create index content_reviews_piece_idx on public.content_reviews (piece_id);

alter table public.content_pieces
  add constraint content_pieces_current_review_fk
  foreign key (current_review_id) references public.content_reviews (id) on delete set null;

create table public.key_insights (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid not null references public.content_pieces (id) on delete cascade,
  position smallint not null,
  heading text not null,
  body text not null,
  unique (piece_id, position) deferrable initially deferred
);

create table public.idea_cards (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid not null references public.content_pieces (id) on delete cascade,
  position smallint not null,
  title text not null,
  body text not null,
  -- Same rule as countWords() in packages/shared/src/content-schema.ts.
  word_count integer generated always as (
    case when body ~ '^\s*$' then 0
    else array_length(regexp_split_to_array(regexp_replace(body, '^\s+|\s+$', '', 'g'), '\s+'), 1)
    end
  ) stored,
  unique (piece_id, position) deferrable initially deferred
);

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid not null references public.content_pieces (id) on delete cascade,
  position smallint not null,
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array'),
  correct_index smallint not null check (correct_index >= 0),
  explanation text not null,
  unique (piece_id, position) deferrable initially deferred
);

-- Stored for a future spaced-repetition feature; no review UI in the MVP (FR-018).
create table public.flashcard_points (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid not null references public.content_pieces (id) on delete cascade,
  position smallint not null,
  front text not null,
  back text not null,
  unique (piece_id, position) deferrable initially deferred
);

create table public.piece_goals (
  piece_id uuid not null references public.content_pieces (id) on delete cascade,
  goal_id smallint not null references public.goals (id),
  is_primary boolean not null default false,
  primary key (piece_id, goal_id)
);

create unique index piece_goals_one_primary on public.piece_goals (piece_id) where is_primary;
create index piece_goals_goal_idx on public.piece_goals (goal_id);

create table public.piece_topics (
  piece_id uuid not null references public.content_pieces (id) on delete cascade,
  topic text not null check (topic <> ''),
  primary key (piece_id, topic)
);

create table public.audio_assets (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid not null references public.content_pieces (id) on delete cascade,
  storage_path text not null,
  duration_sec integer not null check (duration_sec > 0),
  narrator_type text not null check (narrator_type in ('human', 'premium_ai')),
  created_at timestamptz not null default now()
);

create index audio_assets_piece_idx on public.audio_assets (piece_id);

-- ---------------------------------------------------------------------------
-- Version tracking
-- ---------------------------------------------------------------------------

create function public.content_pieces_touch() returns trigger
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
  return new;
end;
$$;

create trigger content_pieces_touch
before update on public.content_pieces
for each row execute function public.content_pieces_touch();

-- Any change to a child row is a content change of its piece.
create function public.bump_piece_content_version() returns trigger
language plpgsql as $$
declare
  pid uuid := coalesce(new.piece_id, old.piece_id);
begin
  update public.content_pieces set content_updated_at = clock_timestamp() where id = pid;
  if tg_op = 'UPDATE' and new.piece_id is distinct from old.piece_id then
    update public.content_pieces set content_updated_at = clock_timestamp() where id = old.piece_id;
  end if;
  return null;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['key_insights', 'idea_cards', 'quiz_questions', 'flashcard_points',
                           'piece_goals', 'piece_topics', 'audio_assets']
  loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I
       for each row execute function public.bump_piece_content_version()',
      t || '_bump_piece_version', t);
  end loop;
end;
$$;
