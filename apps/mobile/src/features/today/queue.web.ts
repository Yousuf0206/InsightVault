// Web dev preview: no SQLite, so nothing is queued (see queue.ts).
import type { SyncHandler, SyncOp } from '@/db/sync-queue';

export const queueSupported = false;

export async function enqueueOp(_op: SyncOp): Promise<void> {}

export async function flushOps(_handler: SyncHandler): Promise<void> {}
