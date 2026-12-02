// Write-ahead sync queue (plan.md Research: "Offline sync").
// Callers enqueue an operation; `flush` replays due operations in order against the server.
// Every queued op must be idempotent server-side, because a flush can be interrupted after
// the server applied an op but before it was removed here.
import type { Database } from './index';

export type SyncOp =
  | { op: 'update_session_progress'; payload: { session_id: string; position: unknown } }
  | { op: 'complete_session'; payload: { session_id: string; client_completed_at: string } }
  | { op: 'submit_quiz_answer'; payload: { question_id: string; chosen_index: number } };

export interface QueuedOp {
  id: number;
  op: SyncOp['op'];
  payload: SyncOp['payload'];
  attempts: number;
}

/** Sends one op to the server. Throw to retry later; resolve when the server accepted it. */
export type SyncHandler = (item: QueuedOp) => Promise<void>;

const MAX_BACKOFF_MS = 15 * 60 * 1000;

export function backoffMs(attempts: number): number {
  return Math.min(MAX_BACKOFF_MS, 2 ** attempts * 1000);
}

export async function enqueue(db: Database, item: SyncOp, now = Date.now()): Promise<void> {
  // Only the latest reading position matters: replace older pending progress for the session.
  if (item.op === 'update_session_progress') {
    await db.runAsync(
      `DELETE FROM sync_queue WHERE op = 'update_session_progress'
         AND json_extract(payload, '$.session_id') = ?`,
      item.payload.session_id,
    );
  }
  await db.runAsync(
    'INSERT INTO sync_queue (op, payload, created_at) VALUES (?, ?, ?)',
    item.op,
    JSON.stringify(item.payload),
    now,
  );
}

export async function pendingCount(db: Database): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM sync_queue');
  return row?.n ?? 0;
}

let flushing = false;

/**
 * Replays due ops in insertion order. Stops at the first failure so later ops never overtake
 * an earlier one (e.g. progress after completion). Returns the number of ops sent.
 */
export async function flush(db: Database, send: SyncHandler, now = Date.now()): Promise<number> {
  if (flushing) return 0;
  flushing = true;
  let sent = 0;
  try {
    const rows = await db.getAllAsync<{
      id: number;
      op: SyncOp['op'];
      payload: string;
      attempts: number;
      next_attempt_at: number;
    }>('SELECT id, op, payload, attempts, next_attempt_at FROM sync_queue ORDER BY id');

    for (const row of rows) {
      if (row.next_attempt_at > now) break;
      const item: QueuedOp = {
        id: row.id,
        op: row.op,
        payload: JSON.parse(row.payload),
        attempts: row.attempts,
      };
      try {
        await send(item);
        await db.runAsync('DELETE FROM sync_queue WHERE id = ?', row.id);
        sent++;
      } catch (err) {
        const attempts = row.attempts + 1;
        await db.runAsync(
          'UPDATE sync_queue SET attempts = ?, next_attempt_at = ?, last_error = ? WHERE id = ?',
          attempts,
          now + backoffMs(attempts),
          err instanceof Error ? err.message : String(err),
          row.id,
        );
        break;
      }
    }
  } finally {
    flushing = false;
  }
  return sent;
}
