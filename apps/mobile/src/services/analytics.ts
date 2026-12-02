// T024: PostHog analytics with a pseudonymous user ID (FR-051, FR-052, Principle VIII).
// Only the Supabase user UUID identifies a user. Never pass emails, names, or free text.
// Users can turn analytics off in Settings → Privacy; the choice is kept on the device and sent
// to the server so server-side events (subscriptions, notifications) skip them too.
import 'expo-sqlite/localStorage/install';
import type {
  AnalyticsEventName,
  AnalyticsEvents,
  CommonEventProperties,
} from '@insightvault/shared';
import * as Application from 'expo-application';
import PostHog from 'posthog-react-native';
import { Platform } from 'react-native';

import { supabase } from '@/services/supabase';

const apiKey = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const host = process.env.EXPO_PUBLIC_POSTHOG_HOST;
const PREF_KEY = 'insightvault.analytics_enabled';

/** Null when no key is configured (local dev, tests): every call becomes a no-op. */
const client: PostHog | null = apiKey ? new PostHog(apiKey, { host }) : null;

let userId: string | null = null;
let enabled = readPreference();
if (!enabled) void client?.optOut();

function readPreference(): boolean {
  try {
    return globalThis.localStorage?.getItem(PREF_KEY) !== 'false';
  } catch {
    return true;
  }
}

/** Whether usage analytics are on for this device (on unless the user turned them off). */
export function isAnalyticsEnabled(): boolean {
  return enabled;
}

async function saveToServer(on: boolean): Promise<boolean> {
  const { error } = await supabase.rpc('set_analytics_enabled', { p_enabled: on });
  return !error;
}

/**
 * Turn usage analytics on or off. Applies on the device at once; returns false if the server
 * couldn't be told (it is sent again at the next sign-in or launch while analytics are off).
 */
export async function setAnalyticsEnabled(on: boolean): Promise<boolean> {
  enabled = on;
  try {
    globalThis.localStorage?.setItem(PREF_KEY, on ? 'true' : 'false');
  } catch {
    // Storage unavailable: the choice still applies for this run.
  }
  if (client) {
    if (on) {
      await client.optIn();
      if (userId) client.identify(userId);
    } else {
      await client.optOut();
    }
  }
  return userId ? saveToServer(on) : true;
}

/** Link events to the pseudonymous Supabase user ID. Call after ensureSession() or sign-in. */
export function identify(supabaseUserId: string): void {
  userId = supabaseUserId;
  if (enabled) client?.identify(supabaseUserId);
  // Keep an opt-out attached to whichever user id is current (e.g. after a guest signs in).
  else void saveToServer(false);
}

/** Forget the user locally (sign-out, account deletion). Keeps the device's opt-out. */
export function resetAnalytics(): void {
  userId = null;
  client?.reset();
  // reset() clears PostHog's own opt-out flag, so apply ours again.
  if (!enabled) void client?.optOut();
}

function commonProperties(): CommonEventProperties | null {
  if (!userId) return null;
  return {
    user_id: userId,
    platform: Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web',
    app_version: Application.nativeApplicationVersion ?? 'unknown',
  };
}

/** Type-safe event capture: the event name decides which properties are required. */
export function track<E extends AnalyticsEventName>(
  event: E,
  properties: AnalyticsEvents[E],
): void {
  if (!client || !enabled) return;
  const common = commonProperties();
  // Events before identify() still go out under PostHog's anonymous device ID (no PII).
  client.capture(event, { ...(common ?? {}), ...properties });
}
