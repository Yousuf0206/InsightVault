// What follows the signed-in user (guest or account): RevenueCat identity (T094), Premium state
// (T099), this device's push token (T106). Runs on launch and on every sign-in, link, merge or
// sign-out, so no screen has to remember to do it.
import { identifyPurchases, logOutPurchases } from '@/services/purchases';
import { registerPushDevice } from '@/services/notifications';
import { supabase } from '@/services/supabase';

import { refreshPremium, resetPremium } from '../purchases/entitlements';

let currentUser: string | null = null;

async function onUser(userId: string | null) {
  if (userId === currentUser) return;
  const previous = currentUser;
  currentUser = userId;
  if (!userId) {
    await logOutPurchases();
    resetPremium();
    return;
  }
  if (previous) resetPremium(); // a different person: don't show their Premium state meanwhile
  await identifyPurchases(userId);
  await refreshPremium();
  void registerPushDevice();
}

export function startAccountSync(): () => void {
  void supabase.auth.getSession().then(({ data }) => onUser(data.session?.user.id ?? null));
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    // Deferred: Supabase calls made inside this callback can deadlock the auth client.
    setTimeout(() => {
      // USER_UPDATED after linking: same id, but is_anonymous changed — refresh.
      if (event === 'USER_UPDATED' && session?.user.id === currentUser) void refreshPremium();
      void onUser(session?.user.id ?? null);
    }, 0);
  });
  return () => data.subscription.unsubscribe();
}
