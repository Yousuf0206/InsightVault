// T092: Account screen — sign in (Apple / Google / email; T087–T089), sign out, delete account
// (T091). Signing in keeps everything done as a guest (FR-035).
import { Stack } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { AppText, Button, Card, Screen, useTheme } from '@/components';
import { AuthError, signOutToGuest, type LinkOutcome } from '@/features/auth/account';
import { continueWithApple, isAppleAvailable } from '@/features/auth/apple';
import { deleteAccount, finishDeletion, type DeletionResult } from '@/features/auth/deleteAccount';
import { EmailSignIn } from '@/features/auth/EmailSignIn';
import { continueWithGoogle, isGoogleAvailable } from '@/features/auth/google';
import { useAccount } from '@/features/auth/useAccount';

const OUTCOME_MESSAGE: Record<LinkOutcome, string> = {
  linked: 'You’re signed in. Everything you did as a guest is saved to your account.',
  merged: 'You’re signed in. Your guest progress was added to your account.',
  signed_in: 'You’re signed in.',
};

const PROVIDER_NAME: Record<string, string> = { apple: 'Apple', google: 'Google', email: 'Email' };

export default function AccountScreen() {
  const { colors } = useTheme();
  const account = useAccount();
  const [apple, setApple] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleted, setDeleted] = useState<DeletionResult | null>(null);

  useEffect(() => {
    void isAppleAvailable().then(setApple);
  }, []);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError(null);
    setMessage(null);
    try {
      await fn();
    } catch (e) {
      if (e instanceof AuthError && e.kind === 'cancelled') return;
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(null);
    }
  };

  const signIn = (key: string, fn: () => Promise<LinkOutcome>) =>
    run(key, async () => setMessage(OUTCOME_MESSAGE[await fn()]));

  if (deleted) {
    const sub = deleted.subscription;
    return (
      <Screen
        edges={['bottom']}
        footer={<Button label="Done" onPress={() => void finishDeletion()} />}
      >
        <Stack.Screen options={{ title: 'Account deleted' }} />
        <AppText variant="title">Your account is deleted</AppText>
        <AppText>Your progress, saves and settings have been removed.</AppText>
        {sub.active ? (
          <Card>
            <AppText variant="heading">Your subscription is still active</AppText>
            <AppText>
              Deleting your account doesn’t cancel a subscription. Cancel it in your{' '}
              {sub.store === 'play_store' ? 'Google Play' : 'App Store'} subscriptions so you aren’t
              charged again.
            </AppText>
            {sub.manage_url ? (
              <Button
                label="Open subscriptions"
                variant="secondary"
                onPress={() => void WebBrowser.openBrowserAsync(sub.manage_url!)}
              />
            ) : null}
          </Card>
        ) : null}
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Account' }} />

      <Card accessible accessibilityRole="summary">
        {account.kind === 'account' ? (
          <>
            <AppText variant="heading">Signed in</AppText>
            {account.email ? <AppText>{account.email}</AppText> : null}
            {account.providers.length ? (
              <AppText variant="caption" muted>
                With {account.providers.map((p) => PROVIDER_NAME[p] ?? p).join(', ')}
              </AppText>
            ) : null}
          </>
        ) : (
          <>
            <AppText variant="heading">You’re using InsightVault as a guest</AppText>
            <AppText muted>
              Sign in to keep your streak, saves and Premium on every device. Everything you’ve done
              so far comes with you.
            </AppText>
          </>
        )}
      </Card>

      {message ? (
        <AppText accessibilityLiveRegion="polite" style={{ color: colors.success }}>
          {message}
        </AppText>
      ) : null}
      {error ? (
        <AppText accessibilityLiveRegion="polite" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : null}

      {account.kind !== 'account' ? (
        <>
          {apple ? (
            <Button
              label="Continue with Apple"
              loading={busy === 'apple'}
              disabled={!!busy}
              onPress={() => signIn('apple', continueWithApple)}
            />
          ) : null}
          {isGoogleAvailable() ? (
            <Button
              label="Continue with Google"
              variant={apple ? 'secondary' : 'primary'}
              loading={busy === 'google'}
              disabled={!!busy}
              onPress={() => signIn('google', continueWithGoogle)}
            />
          ) : null}
          <EmailSignIn onDone={(outcome) => setMessage(OUTCOME_MESSAGE[outcome])} />
        </>
      ) : (
        <Button
          label="Sign out"
          variant="secondary"
          loading={busy === 'signout'}
          disabled={!!busy}
          onPress={() => run('signout', signOutToGuest)}
        />
      )}

      {account.kind !== 'none' ? (
        <Card>
          <AppText variant="heading">Delete account</AppText>
          {confirmDelete ? (
            <>
              <AppText>
                This permanently deletes your progress, streak, saves and settings. It can’t be
                undone.
              </AppText>
              <AppText>
                Deleting your account doesn’t cancel a subscription. If you subscribe, cancel it
                first in Settings → Subscription → Manage subscription.
              </AppText>
              <Button
                label="Delete my account"
                loading={busy === 'delete'}
                disabled={!!busy}
                style={{ backgroundColor: colors.danger }}
                onPress={() => run('delete', async () => setDeleted(await deleteAccount()))}
              />
              <Button
                label="Keep my account"
                variant="ghost"
                disabled={!!busy}
                onPress={() => setConfirmDelete(false)}
              />
            </>
          ) : (
            <Button
              label="Delete account…"
              variant="ghost"
              accessibilityHint="Asks you to confirm first"
              onPress={() => setConfirmDelete(true)}
            />
          )}
        </Card>
      ) : null}

      {Platform.OS === 'web' ? (
        <AppText variant="caption" muted>
          Apple and Google sign-in are available in the iOS and Android apps.
        </AppText>
      ) : null}
    </Screen>
  );
}
