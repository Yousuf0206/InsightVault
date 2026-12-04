// T095: Paywall. Exact local price, trial length, first-charge date and renewal terms before the
// user confirms (FR-038). Principle IV / FR-042: no countdowns, no plan pre-selected, no second
// offer when the user closes or cancels. Reachable only after the first session (T051).
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { PurchasesPackage } from 'react-native-purchases';

import {
  AppText,
  Button,
  Card,
  GradientCard,
  Icon,
  IconButton,
  type IconName,
  PressableScale,
  Screen,
  radius,
  spacing,
  useTheme,
} from '@/components';
import { refreshPremium, usePremium } from '@/features/purchases/entitlements';
import { planInputFromPackage, toPlanView, type PlanView } from '@/features/purchases/plans';
import { track } from '@/services/analytics';
import { buy, getPackages, purchasesAvailable, restore, hasPremium } from '@/services/purchases';

const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL;
const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL;

const INCLUDED: { icon: IconName; text: string }[] = [
  { icon: 'library-outline', text: 'The full library, not just free pieces' },
  { icon: 'headset-outline', text: 'Audio on every piece' },
  { icon: 'bookmarks-outline', text: 'Unlimited saves and collections' },
  { icon: 'cloud-download-outline', text: 'Download pieces to use offline' },
];

interface Plan {
  view: PlanView;
  pkg: PurchasesPackage;
}

export default function PaywallScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { source } = useLocalSearchParams<{ source?: string }>();
  const premium = usePremium();
  // Web / no RevenueCat key: nothing to load, the screen says where to subscribe.
  const [plans, setPlans] = useState<Plan[] | null>(() => (purchasesAvailable() ? null : []));
  const [selected, setSelected] = useState<string | null>(null); // nothing pre-selected
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    track('paywall_viewed', { source: source ?? 'unknown' });
    if (!purchasesAvailable()) return;
    const now = new Date();
    getPackages()
      .then((pkgs) => {
        const list = pkgs
          .map((pkg) => {
            const input = planInputFromPackage(pkg);
            return input ? { view: toPlanView(input, now), pkg } : null;
          })
          .filter((p): p is Plan => p !== null)
          .sort(
            (a, b) => (a.view.kind === 'yearly' ? -1 : 1) - (b.view.kind === 'yearly' ? -1 : 1),
          );
        setPlans(list);
      })
      .catch(() => {
        setPlans([]);
        setError('We couldn’t load the plans. Check your connection and try again.');
      });
  }, [source]);

  const chosen = useMemo(
    () => plans?.find((p) => p.view.id === selected) ?? null,
    [plans, selected],
  );
  const close = () => (router.canGoBack() ? router.back() : router.replace('/today'));

  const onBuy = async () => {
    if (!chosen) return;
    setBusy('buy');
    setError(null);
    try {
      const result = await buy(chosen.pkg);
      if (result.status === 'cancelled') return; // no follow-up offer (FR-042)
      track(chosen.view.trialLabel ? 'trial_started' : 'subscription_started', {
        plan: chosen.view.kind,
      });
      await refreshPremium();
      setNotice(
        chosen.view.trialLabel
          ? `Your free trial has started. We’ll remind you before the first charge on ${chosen.view.firstChargeDate.toLocaleDateString()}.`
          : 'You’re Premium. Thank you!',
      );
    } catch {
      setError('The purchase didn’t go through. You haven’t been charged.');
    } finally {
      setBusy(null);
    }
  };

  const onRestore = async () => {
    setBusy('restore');
    setError(null);
    try {
      const info = await restore();
      await refreshPremium();
      setNotice(
        hasPremium(info)
          ? 'Your Premium subscription is restored.'
          : 'We didn’t find an active subscription for this store account.',
      );
    } catch {
      setError('We couldn’t restore purchases. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen
      footer={
        <>
          {premium.isPremium || notice ? (
            <Button label="Done" onPress={close} />
          ) : (
            <Button
              label={chosen ? chosen.view.cta : 'Choose a plan'}
              disabled={!chosen || !!busy}
              loading={busy === 'buy'}
              onPress={onBuy}
            />
          )}
          {purchasesAvailable() ? (
            <Button
              label="Restore purchases"
              variant="ghost"
              loading={busy === 'restore'}
              disabled={!!busy}
              onPress={onRestore}
            />
          ) : null}
          {!premium.isPremium && !notice ? (
            <Button label="Not now" variant="ghost" disabled={!!busy} onPress={close} />
          ) : null}
        </>
      }
    >
      <IconButton icon="close" label="Close" onPress={close} />
      <GradientCard style={styles.hero}>
        <View style={[styles.heroIcon, { backgroundColor: colors.glass }]}>
          <Icon name="diamond" size={26} color={colors.onGradient} />
        </View>
        <AppText variant="display" style={{ color: colors.onGradient }}>
          InsightVault Premium
        </AppText>
        <AppText style={{ color: colors.onGradientMuted }}>
          Go deeper on every goal, at your own pace.
        </AppText>
      </GradientCard>
      <Card style={styles.list} accessibilityRole="list">
        {INCLUDED.map((line) => (
          <View key={line.text} style={styles.benefit}>
            <View style={[styles.benefitIcon, { backgroundColor: colors.primarySoft }]}>
              <Icon name={line.icon} size={18} color={colors.onPrimarySoft} />
            </View>
            <AppText style={styles.flex}>{line.text}</AppText>
            <Icon name="checkmark-circle" size={20} color={colors.success} />
          </View>
        ))}
      </Card>
      <AppText muted>
        Today’s session, quizzes, streaks and free pieces stay free. No ads in either plan.
      </AppText>

      {notice ? (
        <Card accessibilityLiveRegion="polite" style={styles.noticeRow}>
          <Icon name="checkmark-circle" size={24} color={colors.success} />
          <AppText variant="heading" style={styles.flex}>
            {notice}
          </AppText>
        </Card>
      ) : premium.isPremium ? (
        <Card style={styles.noticeRow}>
          <Icon name="diamond" size={22} color={colors.accent} />
          <AppText variant="heading" style={styles.flex}>
            You already have Premium.
          </AppText>
        </Card>
      ) : plans === null ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel="Loading plans" />
      ) : plans.length === 0 ? (
        <AppText muted>
          {purchasesAvailable()
            ? 'No plans are available right now.'
            : 'Subscriptions are available in the iOS and Android apps.'}
        </AppText>
      ) : (
        <View style={styles.list} accessibilityRole="radiogroup">
          {plans.map(({ view }) => {
            const isSelected = view.id === selected;
            return (
              <PressableScale
                key={view.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={`${view.title}. ${view.price}. ${view.trialLabel ?? 'No free trial'}. ${view.terms}`}
                onPress={() => setSelected(view.id)}
                haptic="select"
                scaleTo={0.98}
                style={[
                  styles.plan,
                  {
                    backgroundColor: isSelected ? colors.primarySoft : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.hairline,
                  },
                ]}
              >
                <View style={styles.planHead}>
                  <View style={styles.flex}>
                    <AppText variant="heading">{view.title}</AppText>
                    <AppText variant="title" style={{ color: colors.accent }}>
                      {view.price}
                    </AppText>
                  </View>
                  <View
                    style={[
                      styles.radio,
                      {
                        borderColor: isSelected ? colors.primary : colors.border,
                        backgroundColor: isSelected ? colors.primary : 'transparent',
                      },
                    ]}
                  >
                    {isSelected && <Icon name="checkmark" size={14} color={colors.onPrimary} />}
                  </View>
                </View>
                <AppText muted>{view.trialLabel ?? 'No free trial'}</AppText>
                <AppText variant="caption">{view.terms}</AppText>
              </PressableScale>
            );
          })}
        </View>
      )}

      {error ? (
        <AppText accessibilityLiveRegion="polite" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : null}

      <AppText variant="caption" muted>
        Payment is charged to your App Store or Google Play account. Subscriptions renew
        automatically unless cancelled at least 24 hours before the end of the current period.
        Manage or cancel anytime in Settings → Subscription.
      </AppText>
      <View style={styles.links}>
        {TERMS_URL ? (
          <Button
            label="Terms of use"
            variant="ghost"
            onPress={() => void WebBrowser.openBrowserAsync(TERMS_URL)}
          />
        ) : null}
        {PRIVACY_URL ? (
          <Button
            label="Privacy policy"
            variant="ghost"
            onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_URL)}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.sm, paddingVertical: spacing.xl },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  list: { gap: spacing.md },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  benefitIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  plan: { borderRadius: radius.lg, padding: spacing.md + 4, gap: spacing.xs, borderWidth: 2 },
  planHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
