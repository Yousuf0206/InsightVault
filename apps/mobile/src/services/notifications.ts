// T050: notification permission. Requested only AFTER the first session's completion screen
// (FR-004, Principle I). Push tokens: registerPushDevice (T106). Taps: startNotificationResponses.
import type { NotificationType } from '@insightvault/shared';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import { track } from './analytics';
import { supabase } from './supabase';

export type PermissionResult = 'granted' | 'denied' | 'unavailable';

/** Asks once; never re-prompts if the user already answered. Never throws. */
export async function requestNotificationPermission(): Promise<PermissionResult> {
  if (Platform.OS === 'web') return 'unavailable';
  try {
    if (Platform.OS === 'android') {
      // Android 13+ shows the prompt only once a channel exists.
      await Notifications.setNotificationChannelAsync('reminders', {
        name: 'Reminders',
        importance: AndroidImportance.DEFAULT,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return 'granted';
    if (current.status !== 'undetermined' || !current.canAskAgain) return 'denied';
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted ? 'granted' : 'denied';
  } catch (e) {
    console.warn('[notifications] permission request failed', e instanceof Error ? e.message : e);
    return 'unavailable';
  }
}

// ---------------------------------------------------------------------------- T106: devices

/** Read without prompting: true when the user already allowed notifications. */
export async function hasNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/**
 * Stores this device's Expo push token for the signed-in user (one row per device, FR-048).
 * Called on launch and after every account change; the server moves the token to whoever is
 * signed in on this device. Never prompts and never throws.
 */
export async function registerPushDevice(): Promise<boolean> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return false;
  if (!Device.isDevice) return false; // simulators have no push token
  if (!(await hasNotificationPermission())) return false;
  try {
    const projectId =
      (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas
        ?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) {
      console.warn('[notifications] no EAS projectId; push tokens need `eas init`');
      return false;
    }
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const { error } = await supabase.rpc('register_push_device', {
      p_token: token,
      p_platform: Platform.OS,
    });
    if (error) throw new Error(error.message);
    return true;
  } catch (e) {
    console.warn('[notifications] register failed', e instanceof Error ? e.message : e);
    return false;
  }
}

// ---------------------------------------------------------------------------- T108: opens

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const TYPES: readonly NotificationType[] = ['daily', 'streak_at_risk', 'trial_ending'];

function handleResponse(response: Notifications.NotificationResponse | null) {
  const data = response?.notification.request.content.data as
    { type?: string; route?: string } | undefined;
  if (!data?.type || !TYPES.includes(data.type as NotificationType)) return;
  track('notification_opened', { notification_type: data.type as NotificationType });
  const route = data.route === '/settings/subscription' ? '/settings/subscription' : '/today';
  router.push(route);
}

/** Tracks `notification_opened` and opens the right screen, including a cold start from a tap. */
export function startNotificationResponses(): () => void {
  if (Platform.OS === 'web') return () => undefined;
  const last = Notifications.getLastNotificationResponse();
  if (last) {
    handleResponse(last);
    Notifications.clearLastNotificationResponse();
  }
  const sub = Notifications.addNotificationResponseReceivedListener(handleResponse);
  return () => sub.remove();
}
