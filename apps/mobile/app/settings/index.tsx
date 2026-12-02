// Settings home: account (T092), subscription (T100), notifications (T107), downloads (T105),
// privacy (analytics switch, policy and terms).
import { useRouter } from 'expo-router';

import { AppText, Screen } from '@/components';
import { useAccount } from '@/features/auth/useAccount';
import { usePremium } from '@/features/purchases/entitlements';
import { SettingsRow } from '@/features/settings/SettingsRow';

export default function SettingsScreen() {
  const router = useRouter();
  const account = useAccount();
  const premium = usePremium();

  return (
    <Screen edges={['bottom']}>
      <SettingsRow
        label="Account"
        detail={
          account.kind === 'account'
            ? (account.email ?? 'Signed in')
            : 'Guest — sign in to keep your progress'
        }
        onPress={() => router.push('/settings/account')}
      />
      <SettingsRow
        label="Subscription"
        detail={premium.isPremium ? 'Premium' : 'Free'}
        onPress={() => router.push('/settings/subscription')}
      />
      <SettingsRow
        label="Notifications"
        detail="Reminder time and types"
        onPress={() => router.push('/settings/notifications')}
      />
      <SettingsRow
        label="Downloads"
        detail="Pieces saved for offline use"
        onPress={() => router.push('/settings/downloads')}
      />
      <SettingsRow
        label="Privacy"
        detail="Analytics, privacy policy and terms"
        onPress={() => router.push('/settings/privacy')}
      />
      <AppText variant="caption" muted>
        InsightVault never shows ads.
      </AppText>
    </Screen>
  );
}
