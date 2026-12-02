// Progress (T074/T075): get_progress recomputes the streak on the server for the user's local
// date. The last result is kept in memory so the tab opens instantly on return visits.
import { useSyncExternalStore } from 'react';

import { supabase } from '@/services/supabase';

export interface Progress {
  current_streak: number;
  longest_streak: number;
  freezes_available: number;
  max_freezes: number;
  insights: number;
  sessions: number;
  minutes: number;
  today_completed: boolean;
  last_counted_local_date: string | null;
}

export interface ProgressState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  progress: Progress | null;
  /** Showing an earlier result because the latest refresh failed. */
  stale: boolean;
}

let state: ProgressState = { status: 'idle', progress: null, stale: false };
const listeners = new Set<() => void>();

function set(patch: Partial<ProgressState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

export const getProgress = () => state;

export function useProgress(): ProgressState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getProgress,
    getProgress,
  );
}

let loading: Promise<void> | null = null;

/** Forget everything (another user signed in, or the account was signed out). */
export const resetProgress = () => set({ status: 'idle', progress: null, stale: false });

export function loadProgress(): Promise<void> {
  loading ??= (async () => {
    if (!state.progress) set({ status: 'loading' });
    try {
      const { data, error } = await supabase.rpc('get_progress');
      if (error) throw new Error(error.message);
      set({ status: 'ready', progress: data as unknown as Progress, stale: false });
    } catch {
      set(state.progress ? { status: 'ready', stale: true } : { status: 'error' });
    } finally {
      loading = null;
    }
  })();
  return loading;
}
