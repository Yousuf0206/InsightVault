// Today store (T060, T061, T063, T064): cache first, then server; offline completion is queued
// with the device time so the server can apply the 72-hour rule (FR-026).
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { TodaySession } from '../src/features/today/api';

const session = (over: Partial<TodaySession> = {}): TodaySession => ({
  session_id: 's-1',
  local_date: '2026-11-26',
  session_type: 'summary',
  fallback_reason: null,
  resume_position: { stage: 1, index: 2 },
  started_at: null,
  completed_at: null,
  piece: { id: 'p-1', estMinutes: 6 } as TodaySession['piece'],
  ...over,
});

const mockApi = {
  fetchTodaySession: jest.fn<() => Promise<TodaySession>>(),
  completeTodaySession: jest.fn<(id: string, at?: string) => Promise<unknown>>(),
  saveSessionProgress: jest.fn<() => Promise<void>>(),
};
const mockCache = {
  loadTodayCache: jest.fn<() => Promise<TodaySession | null>>(),
  saveTodayCache: jest.fn<(s: TodaySession) => Promise<void>>(),
};
const mockQueue = {
  enqueue: jest.fn(async (_db: unknown, _op: unknown) => {}),
  flush: jest.fn(async () => {}),
};
const mockTrack = jest.fn();

jest.mock('../src/features/today/api', () => {
  const actual = jest.requireActual<typeof import('../src/features/today/api')>(
    '../src/features/today/api',
  );
  return { TodayError: actual.TodayError, ...mockApi };
});
jest.mock('@/services/supabase', () => ({ supabase: {} }));
jest.mock('../src/features/today/cache', () => mockCache);
jest.mock('@/db', () => ({ getDb: async () => ({}) }));
jest.mock('@/db/sync-queue', () => mockQueue);
jest.mock('@/services/analytics', () => ({ track: mockTrack }));
jest.mock('../src/features/onboarding/store', () => ({ getOnboarding: () => ({}) }));
jest.mock('../src/features/onboarding/sync', () => ({
  needsSync: () => false,
  syncOnboarding: async () => true,
}));

type Store = typeof import('../src/features/today/store');
let store: Store;
let TodayError: typeof import('../src/features/today/api').TodayError;

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();
  store = require('../src/features/today/store');
  TodayError = require('../src/features/today/api').TodayError;
});

describe('loadToday', () => {
  it('shows the cached session, then replaces it with the server copy', async () => {
    mockCache.loadTodayCache.mockResolvedValue(session({ resume_position: null }));
    mockApi.fetchTodaySession.mockResolvedValue(session());

    await store.loadToday();

    const s = store.getToday();
    expect(s.status).toBe('ready');
    expect(s.fromCache).toBe(false);
    expect(s.session?.resume_position).toEqual({ stage: 1, index: 2 });
    expect(mockCache.saveTodayCache).toHaveBeenCalledWith(session());
  });

  it('keeps showing the cached session when offline', async () => {
    mockCache.loadTodayCache.mockResolvedValue(session());
    mockApi.fetchTodaySession.mockRejectedValue(new TodayError('down', 'offline'));

    await store.loadToday();

    const s = store.getToday();
    expect(s.status).toBe('ready');
    expect(s.fromCache).toBe(true);
    expect(s.error?.kind).toBe('offline');
  });

  it('reports an error when offline with nothing cached', async () => {
    mockCache.loadTodayCache.mockResolvedValue(null);
    mockApi.fetchTodaySession.mockRejectedValue(new TodayError('down', 'offline'));

    await store.loadToday();

    expect(store.getToday().status).toBe('error');
    expect(store.getToday().session).toBeNull();
  });
});

describe('completeToday', () => {
  beforeEach(async () => {
    mockCache.loadTodayCache.mockResolvedValue(null);
    mockApi.fetchTodaySession.mockResolvedValue(session());
    await store.loadToday();
  });

  it('stores the server result and tracks session_completed', async () => {
    mockApi.completeTodaySession.mockResolvedValue({
      streak: 3,
      longest_streak: 5,
      freezes_available: 1,
      insights_collected: 7,
      counted_local_date: '2026-11-26',
      counts_for_streak: true,
      minutes_credited: 6,
    });

    await store.completeToday();

    const s = store.getToday();
    expect(s.session?.completed_at).not.toBeNull();
    expect(s.completion?.streak).toBe(3);
    expect(mockTrack).toHaveBeenCalledWith(
      'session_completed',
      expect.objectContaining({ session_type: 'summary', minutes_credited: 6, offline: false }),
    );
  });

  it('queues an offline completion with the device time (FR-026)', async () => {
    mockApi.completeTodaySession.mockRejectedValue(new TodayError('down', 'offline'));

    await store.completeToday();

    const s = store.getToday();
    expect(s.completedOffline).toBe(true);
    expect(s.completion).toBeNull();
    expect(mockQueue.enqueue).toHaveBeenCalledWith(
      {},
      {
        op: 'complete_session',
        payload: { session_id: 's-1', client_completed_at: s.session?.completed_at },
      },
    );
  });

  it('surfaces a server error instead of pretending it completed', async () => {
    mockApi.completeTodaySession.mockRejectedValue(new TodayError('boom', 'server'));

    await expect(store.completeToday()).rejects.toThrow('boom');

    expect(store.getToday().session?.completed_at).toBeNull();
    expect(mockQueue.enqueue).not.toHaveBeenCalled();
  });
});
