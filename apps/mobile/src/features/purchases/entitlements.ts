// T099: one place for "is this user Premium, and what does that unlock" (FR-043, the Free vs
// Premium table). The server stays the authority: Discover, Stash limits and audio are also
// enforced in SQL (has_premium in 0011/0013/0014). This helper drives the app's UI and the
// device-only features (downloads).
//
// Premium status = the user's `entitlements` row (written by the RevenueCat webhook, so it is the
// same on every device, FR-041) OR an active RevenueCat entitlement on this device (covers the
// seconds between a purchase and the webhook).
import { FREE_COLLECTION_LIMIT, FREE_SAVE_LIMIT } from '@insightvault/shared';
import { useSyncExternalStore } from 'react';

import { getCustomerInfo, hasPremium, onCustomerInfo } from '@/services/purchases';
import { supabase } from '@/services/supabase';

export interface PremiumState {
  isPremium: boolean;
  plan: 'monthly' | 'yearly' | null;
  /** Set while a free trial is running: the first charge happens then (FR-039). */
  trialEndsAt: string | null;
  expiresAt: string | null;
  autoRenew: boolean;
  store: 'app_store' | 'play_store' | null;
  loaded: boolean;
  /** True when this state came from a successful server read (not cache or a failed refresh). */
  verified: boolean;
}

const EMPTY: PremiumState = {
  isPremium: false,
  plan: null,
  trialEndsAt: null,
  expiresAt: null,
  autoRenew: false,
  store: null,
  loaded: false,
  verified: false,
};

// ---------------------------------------------------------------------------- gating rules

export type Tier = 'free' | 'premium';

/** Discover / library: free pieces for everyone, Premium pieces for Premium (others: preview). */
export const canReadPiece = (tier: Tier, premium: boolean) => tier === 'free' || premium;

/** Audio: Premium on every piece; Free only on today's session piece (FR-033). */
export const canPlayAudio = (pieceId: string, todayPieceId: string | null, premium: boolean) =>
  premium || (todayPieceId !== null && pieceId === todayPieceId);

/** Offline downloads are Premium only (FR-044). */
export const canDownload = (premium: boolean) => premium;

/** Limits only block adding; nothing is ever removed (FR-021). */
export const canAddSave = (currentCount: number, premium: boolean) =>
  premium || currentCount < FREE_SAVE_LIMIT;
export const canAddCollection = (currentCount: number, premium: boolean) =>
  premium || currentCount < FREE_COLLECTION_LIMIT;

/** Server row → state. Expired rows are not Premium even before the expiration webhook. */
export function fromRow(
  row: {
    is_premium: boolean;
    plan: string | null;
    trial_ends_at: string | null;
    expires_at: string | null;
    auto_renew: boolean | null;
    store: string | null;
  } | null,
  now = Date.now(),
): PremiumState {
  if (!row) return { ...EMPTY, loaded: true, verified: true };
  const active = row.is_premium && (!row.expires_at || Date.parse(row.expires_at) > now);
  const trialActive = !!row.trial_ends_at && Date.parse(row.trial_ends_at) > now;
  return {
    isPremium: active,
    plan: row.plan === 'monthly' || row.plan === 'yearly' ? row.plan : null,
    trialEndsAt: active && trialActive ? row.trial_ends_at : null,
    expiresAt: row.expires_at,
    autoRenew: !!row.auto_renew,
    store: row.store === 'app_store' || row.store === 'play_store' ? row.store : null,
    loaded: true,
    verified: true,
  };
}

// ---------------------------------------------------------------------------- store

// The last known state is kept on the device so downloads open offline after a cold start
// (US10 scenario 2) and stop opening once the known expiry passes (scenario 3).
const STORAGE_KEY = 'iv.premium.v1';

function readCached(): PremiumState {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const cached = JSON.parse(raw) as PremiumState;
    return { ...EMPTY, ...cached, loaded: true, verified: false };
  } catch {
    return EMPTY;
  }
}

let state: PremiumState = readCached();
const listeners = new Set<() => void>();
const set = (next: PremiumState) => {
  state = next;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // storage unavailable (tests): memory only
  }
  listeners.forEach((l) => l());
};

/** Premium right now, using the known expiry (works offline). */
export function isPremiumNow(s: PremiumState = state, now = Date.now()): boolean {
  return s.isPremium && (!s.expiresAt || Date.parse(s.expiresAt) > now);
}

export function onPremiumChange(listener: (s: PremiumState) => void): () => void {
  const l = () => listener(state);
  listeners.add(l);
  return () => listeners.delete(l);
}

export const getPremium = () => state;

export function usePremium(): PremiumState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

let inflight: Promise<void> | null = null;

/** Reloads from the server and this device's RevenueCat state. Safe to call often. */
export function refreshPremium(): Promise<void> {
  inflight ??= (async () => {
    try {
      const { data: session } = await supabase.auth.getSession();
      const uid = session.session?.user.id;
      if (!uid) return; // no session yet (offline first launch): keep what we know
      const { data, error } = await supabase
        .from('entitlements')
        .select('is_premium, plan, trial_ends_at, expires_at, auto_renew, store')
        .eq('user_id', uid)
        .maybeSingle();
      if (error) throw new Error(error.message);
      let next = fromRow(data);
      const info = await getCustomerInfo();
      if (!next.isPremium && hasPremium(info)) next = { ...next, isPremium: true };
      set(next);
    } catch (e) {
      console.warn('[entitlements] refresh failed', e instanceof Error ? e.message : e);
      if (!state.loaded) set({ ...state, loaded: true, verified: false });
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** Keeps Premium current: RevenueCat updates (renewal, purchase on this device) trigger a reload. */
export function startPremiumSync(): () => void {
  void refreshPremium();
  return onCustomerInfo(() => void refreshPremium());
}

export const resetPremium = () => set(EMPTY);
