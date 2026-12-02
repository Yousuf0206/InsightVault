// T094: RevenueCat. The RevenueCat app user id is always the Supabase user id, so webhooks map
// straight to `entitlements` (T097) and a purchase follows the account to every device (FR-041).
// Store billing only (FR-037). No-op on web or when no key is configured (local dev, tests).
//
// Config: EXPO_PUBLIC_REVENUECAT_IOS_KEY, EXPO_PUBLIC_REVENUECAT_ANDROID_KEY (public SDK keys).
import { Platform } from 'react-native';
import Purchases, {
  LOG_LEVEL,
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesPackage,
} from 'react-native-purchases';

/** The RevenueCat entitlement that unlocks Premium. */
export const PREMIUM_ENTITLEMENT = 'premium';

const apiKey =
  Platform.OS === 'ios'
    ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
    : Platform.OS === 'android'
      ? process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY
      : undefined;

let configuredFor: string | null = null;

export const purchasesAvailable = (): boolean => !!apiKey;

/** Configure once, or switch user after sign-in / merge / sign-out. Never throws. */
export async function identifyPurchases(userId: string): Promise<void> {
  if (!apiKey || configuredFor === userId) return;
  try {
    if (configuredFor === null) {
      if (__DEV__) void Purchases.setLogLevel(LOG_LEVEL.WARN);
      Purchases.configure({ apiKey, appUserID: userId });
    } else {
      await Purchases.logIn(userId);
    }
    configuredFor = userId;
  } catch (e) {
    console.warn('[purchases] identify failed', e instanceof Error ? e.message : e);
  }
}

export async function logOutPurchases(): Promise<void> {
  if (!apiKey || configuredFor === null) return;
  try {
    await Purchases.logOut();
  } catch {
    // logOut throws for anonymous RevenueCat users; nothing to do.
  }
  configuredFor = null;
}

export function hasPremium(info: CustomerInfo | null | undefined): boolean {
  return !!info?.entitlements.active[PREMIUM_ENTITLEMENT];
}

export async function getPackages(): Promise<PurchasesPackage[]> {
  if (!apiKey || configuredFor === null) return [];
  const offerings = await Purchases.getOfferings();
  return offerings.current?.availablePackages ?? [];
}

export type PurchaseResult = { status: 'purchased'; info: CustomerInfo } | { status: 'cancelled' };

export async function buy(pkg: PurchasesPackage): Promise<PurchaseResult> {
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    return { status: 'purchased', info: customerInfo };
  } catch (e) {
    const err = e as { code?: string; userCancelled?: boolean | null };
    if (err.userCancelled || err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) {
      return { status: 'cancelled' };
    }
    throw e;
  }
}

export async function restore(): Promise<CustomerInfo | null> {
  if (!apiKey || configuredFor === null) return null;
  return Purchases.restorePurchases();
}

export async function getCustomerInfo(): Promise<CustomerInfo | null> {
  if (!apiKey || configuredFor === null) return null;
  try {
    return await Purchases.getCustomerInfo();
  } catch {
    return null;
  }
}

export function onCustomerInfo(listener: (info: CustomerInfo) => void): () => void {
  if (!apiKey) return () => undefined;
  Purchases.addCustomerInfoUpdateListener(listener);
  return () => Purchases.removeCustomerInfoUpdateListener(listener);
}

/** Store subscription pages, used when RevenueCat has no managementURL yet. */
export const STORE_MANAGE_URL = {
  ios: 'https://apps.apple.com/account/subscriptions',
  android: 'https://play.google.com/store/account/subscriptions',
} as const;

export async function manageSubscriptionUrl(): Promise<string> {
  const info = await getCustomerInfo();
  if (info?.managementURL) return info.managementURL;
  return Platform.OS === 'android' ? STORE_MANAGE_URL.android : STORE_MANAGE_URL.ios;
}
