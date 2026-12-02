// T095/T099/T098/T103/T107: pure rules behind the paywall, Premium gating, the in-app trial
// reminder, the download storage check and the reminder time stepper.
import { describe, expect, it, jest } from '@jest/globals';

jest.mock('@/services/purchases', () => ({
  getCustomerInfo: jest.fn(),
  hasPremium: jest.fn(),
  onCustomerInfo: jest.fn(),
}));
jest.mock('@/services/supabase', () => ({ supabase: {} }));

import {
  canAddCollection,
  canAddSave,
  canDownload,
  canPlayAudio,
  canReadPiece,
  fromRow,
  isPremiumNow,
} from '../src/features/purchases/entitlements';
import {
  addIsoPeriod,
  describeTrial,
  planInputFromPackage,
  toPlanView,
} from '../src/features/purchases/plans';
import { trialEndingSoon } from '../src/features/purchases/TrialBanner';
import { shiftTime } from '../src/features/settings/time';

const NOW = new Date(2026, 10, 26, 10, 0, 0); // 26 Nov 2026, local time

describe('paywall plans (FR-038)', () => {
  it('yearly with a 7-day trial: first charge date, renewal terms, trial CTA', () => {
    const v = toPlanView(
      {
        id: '$rc_annual',
        kind: 'yearly',
        priceString: '$59.99',
        pricePerMonthString: '$5.00',
        trialPeriod: 'P1W',
      },
      NOW,
      'en-US',
    );
    expect(v.trialLabel).toBe('7-day free trial');
    expect(v.firstChargeDate.getDate()).toBe(3);
    expect(v.firstChargeDate.getMonth()).toBe(11);
    expect(v.terms).toContain('December 3, 2026');
    expect(v.terms).toContain('$59.99 per year');
    expect(v.terms).toMatch(/renewing every year until you cancel/);
    expect(v.price).toBe('$59.99 per year ($5.00 per month)');
    expect(v.cta).toBe('Start free trial');
  });

  it('monthly without a trial is charged today and says so', () => {
    const v = toPlanView(
      {
        id: '$rc_monthly',
        kind: 'monthly',
        priceString: '$9.99',
        pricePerMonthString: null,
        trialPeriod: null,
      },
      NOW,
      'en-US',
    );
    expect(v.trialLabel).toBeNull();
    expect(v.firstChargeDate.getTime()).toBe(NOW.getTime());
    expect(v.terms).toContain('charged today (November 26, 2026)');
    expect(v.cta).toBe('Subscribe for $9.99 per month');
  });

  it('never uses urgency wording (FR-042)', () => {
    const texts = [
      toPlanView(
        {
          id: 'a',
          kind: 'yearly',
          priceString: '$1',
          pricePerMonthString: null,
          trialPeriod: 'P7D',
        },
        NOW,
      ),
      toPlanView(
        {
          id: 'b',
          kind: 'monthly',
          priceString: '$1',
          pricePerMonthString: null,
          trialPeriod: null,
        },
        NOW,
      ),
    ].map((v) => `${v.terms} ${v.cta} ${v.price}`.toLowerCase());
    for (const t of texts)
      expect(t).not.toMatch(/limited time|hurry|only today|offer ends|last chance|countdown/);
  });

  it('ISO periods and trial labels', () => {
    expect(addIsoPeriod(NOW, 'P3D')?.getDate()).toBe(29);
    expect(addIsoPeriod(NOW, 'P1M')?.getMonth()).toBe(11);
    expect(addIsoPeriod(NOW, 'bogus')).toBeNull();
    expect(describeTrial('P7D')).toBe('7-day free trial');
    expect(describeTrial('P1M')).toBe('1-month free trial');
    expect(describeTrial(null)).toBeNull();
  });

  it('reads trials from RevenueCat packages on both stores', () => {
    const base = {
      priceString: '$59.99',
      pricePerMonthString: '$5.00',
      introPrice: null,
      defaultOption: null,
    };
    const ios = planInputFromPackage({
      identifier: '$rc_annual',
      packageType: 'ANNUAL',
      product: { ...base, introPrice: { price: 0, period: 'P1W' } },
    } as never);
    expect(ios?.trialPeriod).toBe('P1W');
    const android = planInputFromPackage({
      identifier: '$rc_annual',
      packageType: 'ANNUAL',
      product: { ...base, defaultOption: { freePhase: { billingPeriod: { iso8601: 'P7D' } } } },
    } as never);
    expect(android?.trialPeriod).toBe('P7D');
    const paidIntro = planInputFromPackage({
      identifier: '$rc_monthly',
      packageType: 'MONTHLY',
      product: { ...base, introPrice: { price: 0.99, period: 'P1M' } },
    } as never);
    expect(paidIntro?.trialPeriod).toBeNull();
    expect(
      planInputFromPackage({ identifier: 'x', packageType: 'LIFETIME', product: base } as never),
    ).toBeNull();
  });
});

describe('Free vs Premium gating (FR-043)', () => {
  it('pieces, audio, downloads, limits', () => {
    expect(canReadPiece('free', false)).toBe(true);
    expect(canReadPiece('premium', false)).toBe(false);
    expect(canReadPiece('premium', true)).toBe(true);
    expect(canPlayAudio('p1', 'p1', false)).toBe(true); // today's piece (FR-033)
    expect(canPlayAudio('p2', 'p1', false)).toBe(false);
    expect(canPlayAudio('p2', null, true)).toBe(true);
    expect(canDownload(false)).toBe(false);
    expect(canAddSave(19, false)).toBe(true);
    expect(canAddSave(20, false)).toBe(false);
    expect(canAddSave(500, true)).toBe(true);
    expect(canAddCollection(1, false)).toBe(false);
    expect(canAddCollection(0, false)).toBe(true);
  });

  it('server rows: expiry wins over a stale is_premium flag', () => {
    const now = Date.parse('2026-11-26T10:00:00Z');
    const row = {
      is_premium: true,
      plan: 'yearly',
      trial_ends_at: null,
      auto_renew: true,
      store: 'app_store',
    };
    expect(fromRow({ ...row, expires_at: '2026-12-01T00:00:00Z' }, now).isPremium).toBe(true);
    expect(fromRow({ ...row, expires_at: '2026-11-01T00:00:00Z' }, now).isPremium).toBe(false);
    expect(fromRow(null, now)).toMatchObject({ isPremium: false, loaded: true, verified: true });
    const s = fromRow({ ...row, expires_at: '2026-12-01T00:00:00Z' }, now);
    expect(isPremiumNow(s, Date.parse('2026-12-02T00:00:00Z'))).toBe(false); // offline, after expiry
  });
});

describe('in-app trial reminder (FR-039)', () => {
  const now = Date.parse('2026-11-26T10:00:00Z');
  it('shows in the last 48 hours of a renewing trial only', () => {
    expect(trialEndingSoon('2026-11-27T10:00:00Z', true, now)).toBe(true);
    expect(trialEndingSoon('2026-11-29T10:00:00Z', true, now)).toBe(false);
    expect(trialEndingSoon('2026-11-27T10:00:00Z', false, now)).toBe(false); // cancelled
    expect(trialEndingSoon('2026-11-25T10:00:00Z', true, now)).toBe(false);
    expect(trialEndingSoon(null, true, now)).toBe(false);
  });
});

describe('reminder time stepper', () => {
  it('wraps around midnight', () => {
    expect(shiftTime('20:00', 15)).toBe('20:15');
    expect(shiftTime('23:45', 15)).toBe('00:00');
    expect(shiftTime('00:00', -15)).toBe('23:45');
  });
});
