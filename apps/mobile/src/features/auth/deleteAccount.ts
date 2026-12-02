// T091: account deletion from Settings (FR-036, US8 scenario 3). The server deletes the user and
// all personal data; the device then forgets everything and starts over as a new guest.
import { resetAnalytics } from '@/services/analytics';
import { logOutPurchases } from '@/services/purchases';
import { ensureSession, supabase } from '@/services/supabase';

import { removeAllDownloads } from '../offline/downloads';
import { dispatch } from '../onboarding/store';
import { resetProgress } from '../progress/store';
import { resetStash } from '../stash/store';
import { resetToday } from '../today/store';

export interface DeletionResult {
  subscription: {
    active: boolean;
    store: 'app_store' | 'play_store' | null;
    manage_url: string | null;
  };
}

export async function deleteAccount(): Promise<DeletionResult> {
  const { data, error } = await supabase.functions.invoke<DeletionResult & { deleted: boolean }>(
    'delete-account',
    { method: 'POST', body: {} },
  );
  if (error || !data?.deleted) {
    let message = 'We couldn’t delete your account. Check your connection and try again.';
    const ctx = (error as { context?: Response } | null)?.context;
    if (ctx && typeof ctx.json === 'function') {
      const body = (await ctx.json().catch(() => null)) as { error?: string } | null;
      if (body?.error) message = body.error;
    }
    throw new Error(message);
  }
  return { subscription: data.subscription };
}

/** After the user has read the guidance: clear the device and go back to onboarding. */
export async function finishDeletion(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
  await logOutPurchases();
  await removeAllDownloads();
  resetAnalytics();
  resetStash();
  resetProgress();
  await resetToday();
  dispatch({ type: 'reset', now: Date.now() });
  void ensureSession(); // a fresh guest, like a new install
}
