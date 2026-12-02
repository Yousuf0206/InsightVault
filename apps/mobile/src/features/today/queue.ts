// Native: Today writes go through the SQLite sync queue (T060, FR-026).
// The web dev preview resolves queue.web.ts instead, so it never bundles SQLite.
import { getDb } from '@/db';
import { enqueue, flush, type SyncHandler, type SyncOp } from '@/db/sync-queue';

export const queueSupported = true;

export async function enqueueOp(op: SyncOp): Promise<void> {
  await enqueue(await getDb(), op);
}

export async function flushOps(handler: SyncHandler): Promise<void> {
  await flush(await getDb(), handler);
}
