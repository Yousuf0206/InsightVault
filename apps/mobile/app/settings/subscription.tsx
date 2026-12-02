// T100: Subscription settings. "Manage subscription" opens the store's subscription page in one
// tap and "Restore purchases" is always visible (FR-040, US9 scenario 3).
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking } from 'react-native';

import { AppText, Button, Card, Screen, useTheme } from '@/components';
import { refreshPremium, usePremium } from '@/features/purchases/entitlements';
import { formatDate } from '@/features/purchases/plans';
import {
  hasPremium,
  manageSubscriptionUrl,
  purchasesAvailable,
  restore,
} from '@/services/purchases';

export default function SubscriptionScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const premium = usePremium();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refreshPremium();
    }, []),
  );

  const onManage = async () => {
    const url = await manageSubscriptionUrl();
    await Linking.openURL(url).catch(() =>
      setMessage('We couldn’t open the store. Open your store’s subscription settings instead.'),
    );
  };

  const onRestore = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const info = await restore();
      await refreshPremium();
      setMessage(
        hasPremium(info)
          ? 'Your Premium subscription is restored.'
          : 'We didn’t find an active subscription for this store account.',
      );
    } catch {
      setMessage('We couldn’t restore purchases. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const storeName =
    premium.store === 'play_store'
      ? 'Google Play'
      : premium.store === 'app_store'
        ? 'the App Store'
        : 'your store';

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Subscription' }} />
      <Card>
        {premium.isPremium ? (
          <>
            <AppText variant="heading">
              Premium{premium.plan ? ` · ${premium.plan === 'yearly' ? 'Yearly' : 'Monthly'}` : ''}
            </AppText>
            {premium.trialEndsAt ? (
              <AppText>
                Free trial until {formatDate(new Date(premium.trialEndsAt))}.{' '}
                {premium.autoRenew
                  ? `Your first charge is on ${formatDate(new Date(premium.trialEndsAt))} unless you cancel before then.`
                  : 'You’ve cancelled, so you won’t be charged.'}
              </AppText>
            ) : premium.expiresAt ? (
              <AppText>
                {premium.autoRenew ? 'Renews' : 'Ends'} on {formatDate(new Date(premium.expiresAt))}
                .
              </AppText>
            ) : null}
            <AppText variant="caption" muted>
              Billed through {storeName}. Cancelling keeps Premium until the end of the period you
              paid for; your saves and progress always stay.
            </AppText>
          </>
        ) : (
          <>
            <AppText variant="heading">Free</AppText>
            <AppText muted>
              You have today’s session, quizzes, streaks, free pieces, 20 saves and 1 collection.
            </AppText>
            <Button
              label="See Premium"
              variant="secondary"
              onPress={() => router.push('/paywall?source=settings')}
            />
          </>
        )}
      </Card>

      <Button
        label="Manage subscription"
        accessibilityHint="Opens your store’s subscription settings"
        onPress={() => void onManage()}
      />
      <Button
        label="Restore purchases"
        variant="secondary"
        loading={busy}
        disabled={!purchasesAvailable()}
        onPress={() => void onRestore()}
      />
      {!purchasesAvailable() ? (
        <AppText variant="caption" muted>
          Purchases are available in the iOS and Android apps.
        </AppText>
      ) : null}
      {message ? (
        <AppText accessibilityLiveRegion="polite" style={{ color: colors.text }}>
          {message}
        </AppText>
      ) : null}
    </Screen>
  );
}
