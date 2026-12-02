// T088: Google Sign-In (iOS + Android). Native Google sheet → ID token → Supabase, linked to the
// guest user (or merged into an existing account; see account.ts). FR-034, US8.
//
// Config: EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID (the OAuth "Web" client; Supabase verifies tokens
// against it) and EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID. Supabase: Auth → Providers → Google enabled
// with both client ids, and "Skip nonce check" on (the native iOS SDK sets its own nonce).
import {
  GoogleSignin,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { Platform } from 'react-native';

import { AuthError, linkOrSignInWithIdToken, type LinkOutcome } from './account';

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

let configured = false;

export function isGoogleAvailable(): boolean {
  return Platform.OS !== 'web' && !!webClientId;
}

export async function continueWithGoogle(): Promise<LinkOutcome> {
  if (!isGoogleAvailable()) {
    throw new AuthError('Google sign-in isn’t set up in this build', 'unavailable');
  }
  if (!configured) {
    GoogleSignin.configure({ webClientId, iosClientId, scopes: ['email'] });
    configured = true;
  }

  let idToken: string | null;
  try {
    if (Platform.OS === 'android') {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    }
    const response = await GoogleSignin.signIn();
    if (response.type === 'cancelled') throw new AuthError('Sign-in cancelled', 'cancelled');
    idToken = response.data.idToken;
  } catch (e) {
    if (e instanceof AuthError) throw e;
    if (isErrorWithCode(e) && e.code === statusCodes.IN_PROGRESS) {
      throw new AuthError('Sign-in is already in progress', 'cancelled');
    }
    if (isErrorWithCode(e) && e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      throw new AuthError('Google Play services aren’t available on this device', 'unavailable');
    }
    throw new AuthError('Google sign-in failed. Please try again.', 'failed');
  }
  if (!idToken) throw new AuthError('Google didn’t return a sign-in token', 'failed');

  const outcome = await linkOrSignInWithIdToken({ provider: 'google', token: idToken });
  // We only need the token once; don't keep a Google session on the device.
  await GoogleSignin.signOut().catch(() => undefined);
  return outcome;
}
