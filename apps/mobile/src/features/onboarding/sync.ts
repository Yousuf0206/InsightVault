// T046: sync onboarding answers and the device time zone to Supabase when online.
// Local state stays the source of truth during onboarding (it must work offline); every sync is
// idempotent, so it can simply be retried on the next launch or foreground.
import { planSession } from '@insightvault/shared';
import { getCalendars } from 'expo-localization';
import { AppState } from 'react-native';

import { ensureSession, supabase } from '@/services/supabase';
import { starterPieceFor } from '@/starter-content';

import { dispatch, getOnboarding } from './store';

const TZ_KEY = 'insightvault.syncedTimezone';

export function deviceTimezone(): string {
  return getCalendars()[0]?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC';
}

let running: Promise<boolean> | null = null;

/** Saves profile, goals and time zone. Resolves false (and retries later) when offline. */
export function syncOnboarding(): Promise<boolean> {
  running ??= (async () => {
    try {
      const s = getOnboarding();
      if (!s.goals.length || !s.dailyMinutes || !s.format) return false;
      const session = await ensureSession();
      if (!session) return false;
      const userId = session.user.id;
      const timezone = deviceTimezone();

      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          daily_minutes: s.dailyMinutes,
          format: s.format,
          timezone,
          onboarding_completed_at: s.onboardingCompletedAt,
          first_session_completed_at: s.firstSessionCompletedAt,
        })
        .eq('user_id', userId);
      if (profileError) throw profileError;

      // Replace goals: the max-4 trigger requires deleting before inserting.
      const { data: goalRows, error: goalsError } = await supabase
        .from('goals')
        .select('id, slug')
        .in('slug', s.goals);
      if (goalsError) throw goalsError;
      const { error: delError } = await supabase
        .from('profile_goals')
        .delete()
        .eq('user_id', userId);
      if (delError) throw delError;
      const { error: insError } = await supabase
        .from('profile_goals')
        .insert((goalRows ?? []).map((g) => ({ user_id: userId, goal_id: g.id })));
      if (insError) throw insError;

      rememberTimezone(timezone);

      // File the bundled first session as that day's completed session, so Today doesn't offer
      // a second Day-1 session and the streak counts (record_first_session, 0010).
      if (s.firstSessionCompletedAt && !s.firstSessionRecordedAt) {
        const piece = starterPieceFor(s.goals);
        const { sessionType } = planSession(s.dailyMinutes, piece.estMinutes);
        const { error: recError } = await supabase.rpc('record_first_session', {
          p_piece_slug: piece.slug,
          p_session_type: sessionType,
          p_completed_at: s.firstSessionCompletedAt,
        });
        if (recError) throw recError;
        dispatch({ type: 'firstSessionRecorded', at: new Date().toISOString() });
      }

      dispatch({ type: 'synced', at: new Date().toISOString() });
      return true;
    } catch (e) {
      console.warn('[onboarding] sync failed; will retry', e instanceof Error ? e.message : e);
      return false;
    } finally {
      running = null;
    }
  })();
  return running;
}

function rememberTimezone(tz: string) {
  try {
    globalThis.localStorage?.setItem(TZ_KEY, tz);
  } catch {
    // ignore
  }
}

/** Calls update_timezone when the device's zone differs from the last one sent (FR-011). */
export async function syncTimezoneIfChanged(): Promise<void> {
  const tz = deviceTimezone();
  let last: string | null = null;
  try {
    last = globalThis.localStorage?.getItem(TZ_KEY) ?? null;
  } catch {
    // ignore
  }
  if (tz === last || !getOnboarding().syncedAt) return;
  const session = await ensureSession();
  if (!session) return;
  const { error } = await supabase.rpc('update_timezone', { p_timezone: tz });
  if (!error) rememberTimezone(tz);
  else console.warn('[onboarding] update_timezone failed', error.message);
}

/** True when answers or the first-session completion haven't reached the server yet. */
export function needsSync(s: ReturnType<typeof getOnboarding>): boolean {
  if (!s.onboardingCompletedAt) return false;
  if (!s.syncedAt) return true;
  return !!s.firstSessionCompletedAt && !s.firstSessionRecordedAt;
}

/** Retries pending syncs on every foreground. Call once from the root layout. */
export function startOnboardingSync(): () => void {
  const run = () => {
    if (needsSync(getOnboarding())) void syncOnboarding();
    else void syncTimezoneIfChanged();
  };
  run();
  const sub = AppState.addEventListener('change', (st) => st === 'active' && run());
  return () => sub.remove();
}
