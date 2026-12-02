// T095: what the paywall shows for each plan. Exact local price from the store, trial length,
// the date of the first charge and the renewal terms, all before the user confirms (FR-038,
// Principle IV). Pure functions, tested in tests/paywall-plans.test.ts.
import type { PurchasesPackage } from 'react-native-purchases';

export type PlanKind = 'yearly' | 'monthly';

export interface PlanInput {
  id: string;
  kind: PlanKind;
  /** Localized by the store, e.g. "$59.99" or "₨16,900". */
  priceString: string;
  /** Localized monthly equivalent for the yearly plan, if the store provides one. */
  pricePerMonthString: string | null;
  /** ISO 8601 duration of the free trial (e.g. "P1W"), or null. */
  trialPeriod: string | null;
}

export interface PlanView {
  id: string;
  kind: PlanKind;
  title: string;
  price: string;
  trialLabel: string | null;
  firstChargeDate: Date;
  /** One sentence the user reads before the store sheet: price, when, renewal. */
  terms: string;
  cta: string;
}

/** Adds an ISO 8601 duration (PnD, PnW, PnM, PnY) to a date. Null for anything else. */
export function addIsoPeriod(from: Date, iso: string): Date | null {
  const m = /^P(\d+)([DWMY])$/.exec(iso.trim().toUpperCase());
  if (!m) return null;
  const n = Number(m[1]);
  const d = new Date(from.getTime());
  switch (m[2]) {
    case 'D':
      d.setDate(d.getDate() + n);
      break;
    case 'W':
      d.setDate(d.getDate() + 7 * n);
      break;
    case 'M':
      d.setMonth(d.getMonth() + n);
      break;
    case 'Y':
      d.setFullYear(d.getFullYear() + n);
      break;
  }
  return d;
}

export function describeTrial(iso: string | null): string | null {
  if (!iso) return null;
  const m = /^P(\d+)([DWMY])$/.exec(iso.trim().toUpperCase());
  if (!m) return null;
  const n = Number(m[1]);
  const days = m[2] === 'D' ? n : m[2] === 'W' ? 7 * n : null;
  if (days !== null) return `${days}-day free trial`;
  const unit = m[2] === 'M' ? 'month' : 'year';
  return `${n}-${unit} free trial`;
}

export function formatDate(d: Date, locale?: string): string {
  return d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
}

export function toPlanView(input: PlanInput, now: Date, locale?: string): PlanView {
  const per = input.kind === 'yearly' ? 'year' : 'month';
  const trialEnd = input.trialPeriod ? addIsoPeriod(now, input.trialPeriod) : null;
  const trialLabel = trialEnd ? describeTrial(input.trialPeriod) : null;
  const firstChargeDate = trialEnd ?? now;
  const date = formatDate(firstChargeDate, locale);

  const terms = trialEnd
    ? `Free until ${date}. Then ${input.priceString} per ${per}, first charged on ${date}, ` +
      `renewing every ${per} until you cancel. Cancel at least 24 hours before ${date} and you ` +
      `won’t be charged. We’ll remind you 2 days and 1 day before.`
    : `${input.priceString} per ${per}, charged today (${date}), renewing every ${per} until ` +
      `you cancel. Cancel anytime in your store subscription settings.`;

  return {
    id: input.id,
    kind: input.kind,
    title: input.kind === 'yearly' ? 'Yearly' : 'Monthly',
    price:
      input.kind === 'yearly' && input.pricePerMonthString
        ? `${input.priceString} per year (${input.pricePerMonthString} per month)`
        : `${input.priceString} per ${per}`,
    trialLabel,
    firstChargeDate,
    terms,
    cta: trialEnd ? 'Start free trial' : `Subscribe for ${input.priceString} per ${per}`,
  };
}

/** Reads a RevenueCat package. Null for package types the paywall doesn't sell. */
export function planInputFromPackage(pkg: PurchasesPackage): PlanInput | null {
  const kind: PlanKind | null =
    pkg.packageType === 'ANNUAL' ? 'yearly' : pkg.packageType === 'MONTHLY' ? 'monthly' : null;
  if (!kind) return null;
  const p = pkg.product;
  // iOS: introductory offer with price 0. Android: the default offer's free phase.
  const iosTrial = p.introPrice && p.introPrice.price === 0 ? p.introPrice.period : null;
  const androidTrial = p.defaultOption?.freePhase?.billingPeriod?.iso8601 ?? null;
  return {
    id: pkg.identifier,
    kind,
    priceString: p.priceString,
    pricePerMonthString: kind === 'yearly' ? (p.pricePerMonthString ?? null) : null,
    trialPeriod: iosTrial ?? androidTrial,
  };
}
