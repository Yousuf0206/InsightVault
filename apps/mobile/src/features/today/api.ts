// Today session API (T055, T060, T061 clients). Server is the source of truth for the date,
// piece, sizing and streak; this module only calls it.
import type { SessionType } from '@insightvault/shared';
import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from '@/services/supabase';
import type { ReaderPiece } from '@/starter-content';

import type { SessionPosition } from '../session/SessionFlow';

export interface TodaySession {
  session_id: string;
  local_date: string;
  session_type: SessionType;
  fallback_reason: string | null;
  resume_position: unknown;
  started_at: string | null;
  completed_at: string | null;
  piece: ReaderPiece & { id: string };
}

export interface CompletionResult {
  streak: number;
  longest_streak: number;
  freezes_available: number;
  insights_collected: number;
  counted_local_date: string;
  counts_for_streak: boolean;
  minutes_credited: number;
}

export class TodayError extends Error {
  constructor(
    message: string,
    /** 'offline' = no response; 'not_onboarded' = 409; 'no_content' = 404; 'server' otherwise */
    readonly kind: 'offline' | 'not_onboarded' | 'no_content' | 'server',
  ) {
    super(message);
  }
}

async function invoke<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  let res: { data: T | null; error: unknown };
  try {
    res = await supabase.functions.invoke<T>(fn, { body });
  } catch (e) {
    throw new TodayError(e instanceof Error ? e.message : 'Network error', 'offline');
  }
  if (res.error) {
    if (res.error instanceof FunctionsHttpError) {
      const status = res.error.context.status as number;
      const detail = (await res.error.context.json().catch(() => ({}))) as { error?: string };
      const message = detail.error ?? `Request failed (${status})`;
      if (status === 409) throw new TodayError(message, 'not_onboarded');
      if (status === 404) throw new TodayError(message, 'no_content');
      throw new TodayError(message, 'server');
    }
    throw new TodayError('Could not reach InsightVault', 'offline');
  }
  return res.data as T;
}

export const fetchTodaySession = () => invoke<TodaySession>('today-session', {});

export const completeTodaySession = (sessionId: string, clientCompletedAt?: string) =>
  invoke<CompletionResult>('complete-session', {
    session_id: sessionId,
    ...(clientCompletedAt ? { client_completed_at: clientCompletedAt } : {}),
  });

export async function saveSessionProgress(
  sessionId: string,
  position: SessionPosition,
): Promise<void> {
  const { error } = await supabase.rpc('update_session_progress', {
    p_session_id: sessionId,
    p_position: position as never,
  });
  if (error) throw new TodayError(error.message, 'server');
}
