// T022: local SQLite schema (plan.md "Local storage" / "Offline sync").
// The server is the source of truth; this is a cache plus a write-ahead queue.
// Migrations are append-only: add a new entry, never edit a shipped one.

export const MIGRATIONS: readonly string[] = [
  // v1
  `
  CREATE TABLE IF NOT EXISTS cached_pieces (
    id TEXT PRIMARY KEY NOT NULL,
    payload TEXT NOT NULL,            -- JSON of the published piece as rendered by the app
    fetched_at INTEGER NOT NULL       -- epoch ms
  );

  -- Today's session for instant open (T063). Keyed by the server-assigned local date.
  CREATE TABLE IF NOT EXISTS today_session (
    local_date TEXT PRIMARY KEY NOT NULL,
    payload TEXT NOT NULL,            -- JSON returned by the today-session edge function
    fetched_at INTEGER NOT NULL
  );

  -- Write-ahead queue replayed on reconnect. Operations are idempotent server-side.
  CREATE TABLE IF NOT EXISTS sync_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    op TEXT NOT NULL,                 -- e.g. 'update_session_progress', 'complete_session'
    payload TEXT NOT NULL,            -- JSON arguments
    created_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    next_attempt_at INTEGER NOT NULL DEFAULT 0,
    last_error TEXT
  );
  CREATE INDEX IF NOT EXISTS sync_queue_due ON sync_queue (next_attempt_at, id);

  -- Offline downloads index (T103). Files live in expo-file-system.
  CREATE TABLE IF NOT EXISTS downloads (
    piece_id TEXT PRIMARY KEY NOT NULL,
    audio_uri TEXT,
    bytes INTEGER NOT NULL DEFAULT 0,
    downloaded_at INTEGER NOT NULL
  );
  `,
  // v2 (T103): what an offline open needs without the server.
  `
  ALTER TABLE downloads ADD COLUMN title TEXT;
  ALTER TABLE downloads ADD COLUMN audio_meta TEXT; -- JSON { duration_sec, narrator_type }
  `,
];
