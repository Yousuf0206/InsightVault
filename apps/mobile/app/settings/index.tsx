// Settings home: account (T092), subscription (T100), notifications (T107), downloads (T105),
// privacy (analytics switch, policy and terms).
import { useRouter } from 'expo-router';

import { StyleSheet, View } from 'react-native';

import { AppText, Icon, Screen, spacing, useTheme } from '@/components';
import { useAccount } from '@/features/auth/useAccount';
import { usePremium } from '@/features/purchases/entitlements';
import { SettingsRow } from '@/features/settings/SettingsRow';

export default function SettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const account = useAccount();
  const premium = usePremium();

  return (
    <Screen edges={['bottom']}>
      <SettingsRow
        label="Account"
        icon="person-circle-outline"
        detail={
          account.kind === 'account'
            ? (account.email ?? 'Signed in')
            : 'Guest — sign in to keep your progress'
        }
        onPress={() => router.push('/settings/account')}
      />
      <SettingsRow
        label="Subscription"
        icon="diamond-outline"
        detail={premium.isPremium ? 'Premium' : 'Free'}
        onPress={() => router.push('/settings/subscription')}
      />
      <SettingsRow
        label="Notifications"
        icon="notifications-outline"
        tone="streak"
        detail="Reminder time and types"
        onPress={() => router.push('/settings/notifications')}
      />
      <SettingsRow
        label="Downloads"
        icon="cloud-download-outline"
        tone="success"
        detail="Pieces saved for offline use"
        onPress={() => router.push('/settings/downloads')}
      />
      <SettingsRow
        label="Privacy"
        icon="shield-checkmark-outline"
        detail="Analytics, privacy policy and terms"
        onPress={() => router.push('/settings/privacy')}
      />
      <View style={styles.footer}>
        <Icon name="heart" size={14} color={colors.textMuted} />
        <AppText variant="caption" muted>
          InsightVault never shows ads.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.sm,
  },
});
