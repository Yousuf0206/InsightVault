-- T015: user activity tables (plan.md Data model; FR-006..FR-011, FR-019..FR-027).
-- Writes to these tables go through RPCs / edge functions so rules (limits, streak dates)
-- are enforced server-side. RLS is in 0005_rls.sql.

create table public.daily_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  -- Server-assigned local date from profiles.timezone (FR-011). Never the device date.
  local_date date not null,
  piece_id uuid not null references public.content_pieces (id),
  session_type text not null check (session_type in ('cards', 'summary')),
  fallback_reason text,
  progress jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  completed_at timestamptz,
  -- Offline replay: device-reported completion time, and when it reached the server (FR-026).
  client_completed_at timestamptz,
  synced_at timestamptz,
  counts_for_streak boolean,
  -- 5 for cards; piece est_minutes for summary (FR-027). Set on completion.
  minutes_credited smallint check (minutes_credited >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, local_date)
);

create index daily_sessions_piece_idx on public.daily_sessions (piece_id);

create table public.piece_views (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  piece_id uuid not null references public.content_pieces (id) on delete cascade,
  first_seen_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (user_id, piece_id)
);

create table public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  question_id uuid not null references public.quiz_questions (id) on delete cascade,
  chosen_index smallint not null check (chosen_index >= 0),
  is_correct boolean not null,
  answered_at timestamptz not null default now()
);

create index quiz_answers_user_idx on public.quiz_answers (user_id, question_id);

-- item_id is a content_pieces.id (piece) or idea_cards.id (card). Not a foreign key on purpose:
-- saved items must survive unpublishing (FR-022); get_stash resolves availability.
create table public.saved_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  item_type text not null check (item_type in ('piece', 'card')),
  item_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, item_type, item_id)
);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create index collections_user_idx on public.collections (user_id);

create table public.collection_items (
  collection_id uuid not null references public.collections (id) on delete cascade,
  saved_item_id uuid not null references public.saved_items (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (collection_id, saved_item_id)
);

create table public.streaks (
  user_id uuid primary key references public.profiles (user_id) on delete cascade,
  current integer not null default 0 check (current >= 0),
  longest integer not null default 0 check (longest >= 0),
  last_counted_local_date date,
  freezes_available smallint not null default 0 check (freezes_available between 0 and 2),
  days_since_last_freeze_earned smallint not null default 0 check (days_since_last_freeze_earned >= 0),
  updated_at timestamptz not null default now()
);
