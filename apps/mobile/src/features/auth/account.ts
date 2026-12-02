// T090: turning the guest (anonymous) user into an account without losing anything.
//   * New identity → link it to the guest user: same user id, every row stays (US8 scenario 1).
//   * Identity already has an account → get a merge token as the guest, sign in to the account,
//     redeem the token: the server moves the guest's data across (claim_merge, 0015) and the app
//     adopts the account's answers (scenario 2).
import type { DailyMinutes, GoalSlug, LearningFormat } from '@insightvault/shared';
import type { Session, SignInWithIdTokenCredentials } from '@supabase/supabase-js';

import { identify, resetAnalytics } from '@/services/analytics';
import { ensureSession, supabase } from '@/services/supabase';

import { dispatch, getOnboarding } from '../onboarding/store';
import { needsSync, syncOnboarding } from '../onboarding/sync';
import { resetProgress } from '../progress/store';
import { resetStash } from '../stash/store';
import { resetToday } from '../today/store';

export type LinkOutcome = 'linked' | 'merged' | 'signed_in';

export class AuthError extends Error {
  constructor(
    message: string,
    readonly kind: 'cancelled' | 'unavailable' | 'invalid_code' | 'failed',
  ) {
    super(message);
  }
}

export async function isGuest(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.is_anonymous ?? true;
}

/** Errors that mean "this identity already belongs to another account". */
export function isTakenError(e: { code?: string; message?: string } | null | undefined): boolean {
  if (!e) return false;
  return (
    e.code === 'identity_already_exists' ||
    e.code === 'email_exists' ||
    e.code === 'user_already_exists' ||
    /already (been )?(registered|linked|exists)/i.test(e.message ?? '')
  );
}

/**
 * Runs `signIn` (which switches the session to an existing account) and moves the guest's data
 * into it. The guest's answers are synced first so nothing local is lost.
 */
export async function signInAndMerge(signIn: () => Promise<Session>): Promise<LinkOutcome> {
  if (needsSync(getOnboarding())) await syncOnboarding();
  const { data: token, error: tokenError } = await supabase.rpc('create_merge_token');
  if (tokenError || !token) throw new AuthError('Couldn’t prepare your guest data', 'failed');

  await signIn();
  const { error } = await supabase.rpc('claim_merge', { p_token: token });
  if (error) {
    // Signed in, but the guest data stayed behind (expired token, offline). Say so plainly.
    console.warn('[auth] merge failed', error.message);
    await afterAccountChange();
    throw new AuthError(
      'You’re signed in, but we couldn’t bring over your guest progress. Please try again.',
      'failed',
    );
  }
  await afterAccountChange();
  return 'merged';
}

/**
 * Apple and Google (T087, T088): link the provider's ID token to the guest user; if the identity
 * already has an account, sign in to it and merge the guest's data. With no session at all
 * (first launch was offline) it is a plain sign-in.
 */
export async function linkOrSignInWithIdToken(
  credentials: SignInWithIdTokenCredentials,
): Promise<LinkOutcome> {
  const signIn = async (): Promise<Session> => {
    const { data, error } = await supabase.auth.signInWithIdToken(credentials);
    if (error || !data.session) {
      throw new AuthError(error?.message ?? 'Sign-in failed', 'failed');
    }
    return data.session;
  };

  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session || !session.user.is_anonymous) {
    await signIn();
    await afterAccountChange();
    return 'signed_in';
  }

  const { error } = await supabase.auth.linkIdentity(credentials);
  if (!error) {
    await supabase.auth.refreshSession(); // new JWT with is_anonymous = false
    return 'linked';
  }
  if (!isTakenError(error)) throw new AuthError(error.message, 'failed');
  return signInAndMerge(signIn);
}

/** Re-reads everything for the account now signed in. */
export async function afterAccountChange(): Promise<void> {
  const session = await ensureSession();
  if (!session) return;
  identify(session.user.id);
  const { data: profile } = await supabase
    .from('profiles')
    .select('daily_minutes, format, onboarding_completed_at, first_session_completed_at')
    .eq('user_id', session.user.id)
    .maybeSingle();
  if (profile?.daily_minutes && profile.format) {
    const { data: goals } = await supabase
      .from('profile_goals')
      .select('goals(slug)')
      .eq('user_id', session.user.id);
    const slugs = (goals ?? [])
      .map((g) => (g.goals as unknown as { slug: GoalSlug } | null)?.slug)
      .filter((s): s is GoalSlug => !!s);
    if (slugs.length) {
      dispatch({
        type: 'adoptAccount',
        goals: slugs,
        dailyMinutes: profile.daily_minutes as DailyMinutes,
        format: profile.format as LearningFormat,
        onboardingCompletedAt: profile.onboarding_completed_at,
        firstSessionCompletedAt: profile.first_session_completed_at,
        at: new Date().toISOString(),
      });
    }
  }
  resetStash();
  resetProgress();
  await resetToday();
}

/** Signs out and starts again as a new guest (local data is cleared; the account keeps it). */
export async function signOutToGuest(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' });
  resetAnalytics();
  resetStash();
  resetProgress();
  await resetToday();
  dispatch({ type: 'reset', now: Date.now() });
  await ensureSession();
}
