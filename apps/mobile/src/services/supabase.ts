// T021: Supabase client + anonymous session on first launch (FR-001, Principle I).
// Setup follows the Expo SDK 58 Supabase guide: session persisted via expo-sqlite's localStorage,
// no URL session detection, token refresh paused while the app is in the background.
import 'expo-sqlite/localStorage/install';

import type { Database } from '@insightvault/shared';
import { createClient, type Session } from '@supabase/supabase-js';
import { AppState } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
// Accepts either a legacy anon key or a publishable key; both are client-safe.
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY. Copy apps/mobile/.env.example to apps/mobile/.env.',
  );
}

export const supabase = createClient<Database>(supabaseUrl, supabaseKey, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});

let pending: Promise<Session | null> | null = null;

/**
 * Returns the current session, creating an anonymous one on first launch.
 * Never throws: when offline on first launch it resolves to null and onboarding continues
 * on local data (starter content, T048); call again when connectivity returns.
 */
export function ensureSession(): Promise<Session | null> {
  pending ??= (async () => {
    try {
      const { data } = await supabase.auth.getSession();
      if (data.session) return data.session;

      const { data: anon, error } = await supabase.auth.signInAnonymously();
      if (error) {
        console.warn('[supabase] anonymous sign-in failed', error.message);
        return null;
      }
      return anon.session;
    } finally {
      pending = null;
    }
  })();
  return pending;
}
