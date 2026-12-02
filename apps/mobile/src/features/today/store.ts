// Today session state shared by the Today tab and the session screen.
// Order on load: cached session (instant, T063) → server refresh. Progress and offline
// completions go through the SQLite sync queue on native (T060, FR-026).
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { track } from '@/services/analytics';

import { getOnboarding } from '../onboarding/store';
import { needsSync, syncOnboarding } from '../onboarding/sync';
import type { SessionPosition } from '../session/SessionFlow';
import {
  completeTodaySession,
  fetchTodaySession,
  saveSessionProgress,
  TodayError,
  type CompletionResult,
  type TodaySession,
} from './api';
import { clearTodayCache, loadTodayCache, saveTodayCache } from './cache';
import { enqueueOp, flushOps, queueSupported } from './queue';

export interface TodayState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  session: TodaySession | null;
  /** True while showing a cached session that hasn't been confirmed by the server yet. */
  fromCache: boolean;
  completion: CompletionResult | null;
  /** Completed offline; the server will confirm on the next sync. */
  completedOffline: boolean;
  error: TodayError | null;
}

let state: TodayState = {
  status: 'idle',
  session: null,
  fromCache: false,
  completion: null,
  completedOffline: false,
  error: null,
};
const listeners = new Set<() => void>();

function set(patch: Partial<TodayState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

export const getToday = () => state;

export function useToday(): TodayState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getToday,
    getToday,
  );
}

let loading: Promise<void> | null = null;

/** Forget everything (another user signed in, or the account was signed out). */
export async function resetToday(): Promise<void> {
  if (progressTimer) clearTimeout(progressTimer);
  progressTimer = null;
  unsavedPosition = null;
  set({
    status: 'idle',
    session: null,
    fromCache: false,
    completion: null,
    completedOffline: false,
    error: null,
  });
  await clearTodayCache();
}

/** Shows the cached session at once, then refreshes from the server. */
export function loadToday(): Promise<void> {
  loading ??= (async () => {
    try {
      if (!state.session) {
        const cached = await loadTodayCache();
        if (cached) set({ session: cached, fromCache: true, status: 'ready' });
        else set({ status: 'loading' });
      }
      // Day 1: file the onboarding session first, or the server would create a second one.
      if (needsSync(getOnboarding())) await syncOnboarding();
      const fresh = await fetchTodaySession();
      const sameSession = state.session?.session_id === fresh.session_id;
      set({
        // Keep a reading position the server hasn't confirmed yet (a save may be in flight).
        session:
          sameSession && unsavedPosition
            ? { ...fresh, resume_position: state.session!.resume_position }
            : fresh,
        fromCache: false,
        status: 'ready',
        error: null,
        completion: sameSession ? state.completion : null,
        completedOffline: sameSession ? state.completedOffline && !fresh.completed_at : false,
      });
      await saveTodayCache(fresh);
      void flushQueue();
    } catch (e) {
      const error = e instanceof TodayError ? e : new TodayError(String(e), 'server');
      // Keep showing a cached session when offline.
      set({ error, status: state.session ? 'ready' : 'error' });
    } finally {
      loading = null;
    }
  })();
  return loading;
}

// ---------------------------------------------------------------------------
// Progress (T060): debounced; queued on native when offline.
// ---------------------------------------------------------------------------
let progressTimer: ReturnType<typeof setTimeout> | null = null;
/** The latest local position until the server (or the offline queue) has it. */
let unsavedPosition: SessionPosition | null = null;

/** Called when the session screen opens; fires session_started once per session (T064). */
export function markStarted() {
  const s = state.session;
  if (!s || s.started_at || s.completed_at) return;
  set({ session: { ...s, started_at: new Date().toISOString() } });
  track('session_started', {
    session_id: s.session_id,
    piece_id: s.piece.id,
    session_type: s.session_type,
    is_first_session: false,
  });
}

export function setPosition(position: SessionPosition) {
  const s = state.session;
  if (!s) return;
  set({ session: { ...s, resume_position: position } });
  unsavedPosition = position;
  if (progressTimer) clearTimeout(progressTimer);
  progressTimer = setTimeout(() => {
    progressTimer = null;
    const done = () => {
      if (unsavedPosition === position) unsavedPosition = null;
    };
    void saveSessionProgress(s.session_id, position)
      .catch(() =>
        enqueueOp({
          op: 'update_session_progress',
          payload: { session_id: s.session_id, position },
        }),
      )
      .then(done, done);
    if (state.session?.session_id === s.session_id) void saveTodayCache(state.session);
  }, 600);
}

// ---------------------------------------------------------------------------
// Completion (T061)
// ---------------------------------------------------------------------------
export async function completeToday(): Promise<void> {
  const s = state.session;
  if (!s || s.completed_at) return;
  const completedAt = new Date().toISOString();
  try {
    const result = await completeTodaySession(s.session_id);
    const done = { ...s, completed_at: completedAt };
    set({ session: done, completion: result, completedOffline: false, error: null });
    await saveTodayCache(done);
    track('session_completed', {
      session_id: s.session_id,
      piece_id: s.piece.id,
      session_type: s.session_type,
      minutes_credited: result.minutes_credited,
      offline: false,
    });
    track('streak_updated', {
      current_streak: result.streak,
      longest_streak: result.longest_streak,
      freezes_available: result.freezes_available,
    });
  } catch (e) {
    if (e instanceof TodayError && e.kind === 'offline' && queueSupported) {
      // FR-026: keep the device time; the server applies the 72-hour rule when it syncs.
      await enqueueOp({
        op: 'complete_session',
        payload: { session_id: s.session_id, client_completed_at: completedAt },
      });
      const done = { ...s, completed_at: completedAt };
      set({ session: done, completedOffline: true });
      await saveTodayCache(done);
      track('session_completed', {
        session_id: s.session_id,
        piece_id: s.piece.id,
        session_type: s.session_type,
        minutes_credited: s.session_type === 'cards' ? 5 : s.piece.estMinutes,
        offline: true,
      });
      return;
    }
    set({ error: e instanceof TodayError ? e : new TodayError(String(e), 'server') });
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Sync queue replay (native only; queue.web.ts is a no-op)
// ---------------------------------------------------------------------------
export async function flushQueue(): Promise<void> {
  await flushOps(async (item) => {
    if (item.op === 'update_session_progress') {
      const p = item.payload as { session_id: string; position: SessionPosition };
      await saveSessionProgress(p.session_id, p.position);
    } else if (item.op === 'complete_session') {
      const p = item.payload as { session_id: string; client_completed_at: string };
      const result = await completeTodaySession(p.session_id, p.client_completed_at);
      if (state.session?.session_id === p.session_id)
        set({ completion: result, completedOffline: false });
    }
  });
}

/** Refresh Today and replay queued writes whenever the app returns to the foreground. */
export function startTodaySync(): () => void {
  const sub = AppState.addEventListener('change', (st) => {
    if (st === 'active') {
      void flushQueue();
      if (state.status !== 'idle') void loadToday();
    }
  });
  return () => sub.remove();
}
