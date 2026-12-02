// Settings → Privacy analytics switch: on by default, stops events when off, survives reset(),
// and is sent to the server for the current user.
import { beforeEach, expect, jest, test } from '@jest/globals';

const mockCapture = jest.fn();
const mockOptOut = jest.fn(() => Promise.resolve());
const mockOptIn = jest.fn(() => Promise.resolve());
const mockIdentify = jest.fn();
const mockReset = jest.fn();
const mockRpc = jest.fn((_fn: string, _args: unknown) => Promise.resolve({ error: null as unknown }));

jest.mock('expo-sqlite/localStorage/install', () => ({}));
jest.mock('expo-application', () => ({ nativeApplicationVersion: '1.0.0' }));
jest.mock('posthog-react-native', () =>
  jest.fn().mockImplementation(() => ({
    capture: mockCapture,
    optOut: mockOptOut,
    optIn: mockOptIn,
    identify: mockIdentify,
    reset: mockReset,
  })),
);
jest.mock('@/services/supabase', () => ({ supabase: { rpc: mockRpc } }));

type Analytics = typeof import('@/services/analytics');

function load(stored: string | null): Analytics {
  const store = new Map<string, string>();
  if (stored !== null) store.set('insightvault.analytics_enabled', stored);
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  };
  process.env.EXPO_PUBLIC_POSTHOG_KEY = 'test-key';
  let mod!: Analytics;
  jest.isolateModules(() => {
    mod = require('@/services/analytics') as Analytics;
  });
  return mod;
}

beforeEach(() => {
  jest.clearAllMocks();
});

test('on by default: events are sent', () => {
  const a = load(null);
  expect(a.isAnalyticsEnabled()).toBe(true);
  a.identify('u1');
  a.track('paywall_viewed', { source: 'settings' } as never);
  expect(mockCapture).toHaveBeenCalledTimes(1);
  expect(mockOptOut).not.toHaveBeenCalled();
});

test('turning off stops events, opts out of PostHog and tells the server', async () => {
  const a = load(null);
  a.identify('u1');
  await expect(a.setAnalyticsEnabled(false)).resolves.toBe(true);
  expect(mockOptOut).toHaveBeenCalled();
  expect(mockRpc).toHaveBeenCalledWith('set_analytics_enabled', { p_enabled: false });
  a.track('paywall_viewed', { source: 'settings' } as never);
  expect(mockCapture).not.toHaveBeenCalled();
});

test('a stored opt-out applies at startup, is re-sent on identify, and survives reset', () => {
  const a = load('false');
  expect(a.isAnalyticsEnabled()).toBe(false);
  expect(mockOptOut).toHaveBeenCalledTimes(1);
  a.identify('u2');
  expect(mockIdentify).not.toHaveBeenCalled();
  expect(mockRpc).toHaveBeenCalledWith('set_analytics_enabled', { p_enabled: false });
  a.resetAnalytics();
  expect(mockReset).toHaveBeenCalled();
  expect(mockOptOut).toHaveBeenCalledTimes(2);
});

test('turning back on opts in and re-identifies', async () => {
  const a = load('false');
  a.identify('u3');
  await a.setAnalyticsEnabled(true);
  expect(mockOptIn).toHaveBeenCalled();
  expect(mockIdentify).toHaveBeenCalledWith('u3');
  expect(mockRpc).toHaveBeenLastCalledWith('set_analytics_enabled', { p_enabled: true });
});

test('a failed server update is reported but the device setting still applies', async () => {
  const a = load(null);
  a.identify('u4');
  mockRpc.mockResolvedValueOnce({ error: { message: 'offline' } } as never);
  await expect(a.setAnalyticsEnabled(false)).resolves.toBe(false);
  expect(a.isAnalyticsEnabled()).toBe(false);
});
