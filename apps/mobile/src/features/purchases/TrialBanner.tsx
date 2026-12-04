// T098 (in-app part): a trial-ending reminder on the Today tab during the last 48 hours of the
// yearly trial (FR-039). Push reminders at 48h and 24h come from send-notifications.
import { useRouter } from 'expo-router';

import { AppText, Button, Card } from '@/components';

import { usePremium } from './entitlements';
import { formatDate } from './plans';

const WINDOW_MS = 48 * 60 * 60 * 1000;

export function trialEndingSoon(
  trialEndsAt: string | null,
  autoRenew: boolean,
  now = Date.now(),
): boolean {
  if (!trialEndsAt || !autoRenew) return false;
  const left = Date.parse(trialEndsAt) - now;
  return left > 0 && left <= WINDOW_MS;
}

export function TrialBanner() {
  const router = useRouter();
  const premium = usePremium();
  if (!premium.isPremium || !trialEndingSoon(premium.trialEndsAt, premium.autoRenew)) return null;
  const date = formatDate(new Date(premium.trialEndsAt!));
  return (
    <Card accessibilityRole="alert">
      <AppText variant="heading">Your free trial ends on {date}</AppText>
      <AppText>
        Your yearly plan starts then and you’ll be charged unless you cancel before {date}.
      </AppText>
      <Button
        label="Manage subscription"
        variant="secondary"
        icon="card-outline"
        onPress={() => router.push('/settings/subscription')}
      />
    </Card>
  );
}
