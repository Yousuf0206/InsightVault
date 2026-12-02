// T063 on the web dev preview: no SQLite, so the session is cached in localStorage.
import type { TodaySession } from './api';

const KEY = 'insightvault.todaySession';

export async function saveTodayCache(session: TodaySession): Promise<void> {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(session));
  } catch (e) {
    console.warn('[today] cache write failed', e instanceof Error ? e.message : e);
  }
}

export async function loadTodayCache(): Promise<TodaySession | null> {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    return raw ? (JSON.parse(raw) as TodaySession) : null;
  } catch {
    return null;
  }
}

export async function clearTodayCache(): Promise<void> {
  try {
    globalThis.localStorage?.removeItem(KEY);
  } catch {
    // nothing cached
  }
}
