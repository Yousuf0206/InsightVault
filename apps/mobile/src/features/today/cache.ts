// T063: cache today's session for instant open (plan.md: "instant from cache for returning
// users"). Native: SQLite today_session table. The web dev preview uses cache.web.ts.
import { getDb } from '@/db';

import type { TodaySession } from './api';

export async function saveTodayCache(session: TodaySession): Promise<void> {
  try {
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM today_session WHERE local_date <> ?', session.local_date);
      await db.runAsync(
        'INSERT OR REPLACE INTO today_session (local_date, payload, fetched_at) VALUES (?, ?, ?)',
        session.local_date,
        JSON.stringify(session),
        Date.now(),
      );
    });
  } catch (e) {
    console.warn('[today] cache write failed', e instanceof Error ? e.message : e);
  }
}

/** The last cached session (it may be from an earlier day; callers refresh from the server). */
export async function loadTodayCache(): Promise<TodaySession | null> {
  try {
    const db = await getDb();
    const row = await db.getFirstAsync<{ payload: string }>(
      'SELECT payload FROM today_session ORDER BY local_date DESC LIMIT 1',
    );
    return row ? (JSON.parse(row.payload) as TodaySession) : null;
  } catch {
    return null;
  }
}

export async function clearTodayCache(): Promise<void> {
  try {
    const db = await getDb();
    await db.runAsync('DELETE FROM today_session');
  } catch {
    // nothing cached
  }
}
