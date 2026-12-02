// T087: Sign in with Apple (iOS). Native sheet → Apple ID token → Supabase, linked to the guest
// user (or merged into an existing account; see account.ts). FR-034, US8.
//
// Supabase setup: Auth → Providers → Apple enabled, with the app's bundle id in "Client IDs".
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

import { AuthError, linkOrSignInWithIdToken, type LinkOutcome } from './account';

export async function isAppleAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function continueWithApple(): Promise<LinkOutcome> {
  // Apple gets the SHA-256 of the nonce; Supabase gets the raw nonce and compares the hash.
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);

  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      // Email only: we never ask for or store a name (FR-052).
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
    });
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') {
      throw new AuthError('Sign-in cancelled', 'cancelled');
    }
    throw new AuthError('Sign in with Apple isn’t available right now', 'unavailable');
  }
  if (!credential.identityToken) {
    throw new AuthError('Apple didn’t return a sign-in token', 'failed');
  }
  return linkOrSignInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
    nonce: rawNonce,
  });
}
