// Stash store (T067, T071): optimistic save, rollback on limit or error, analytics events.
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { Stash, StashLimits, ToggleResult } from '../src/features/stash/api';

const limits = (over: Partial<StashLimits> = {}): StashLimits => ({
  premium: false,
  saves_used: 0,
  saves_limit: 20,
  collections_used: 0,
  collections_limit: 1,
  ...over,
});
const emptyStash: Stash = { items: [], collections: [], limits: limits() };

const mockApi = {
  fetchStash: jest.fn<() => Promise<Stash>>(),
  toggleSaveRpc: jest.fn<(type: string, id: string) => Promise<ToggleResult>>(),
  createCollectionRpc: jest.fn<(name: string) => Promise<unknown>>(),
  renameCollectionRow: jest.fn(),
  deleteCollectionRow: jest.fn(),
  addToCollectionRow: jest.fn(),
  removeFromCollectionRow: jest.fn(),
};
const mockTrack = jest.fn();

jest.mock('../src/features/stash/api', () => mockApi);
jest.mock('@/services/analytics', () => ({ track: mockTrack }));
const mockReconcile = jest.fn(async (_items: unknown) => undefined);
jest.mock('../src/features/offline/downloads', () => ({ reconcileWithStash: mockReconcile }));

type Store = typeof import('../src/features/stash/store');
let store: Store;

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockApi.fetchStash.mockResolvedValue(emptyStash);
  store = require('../src/features/stash/store');
});

describe('toggleSave', () => {
  it('shows the item as saved at once and tracks item_saved', async () => {
    let answer!: (r: ToggleResult) => void;
    mockApi.toggleSaveRpc.mockReturnValue(new Promise((r) => (answer = r)));

    const done = store.toggleSave('card', 'c-1');
    expect(store.isSaved(store.getStash(), 'card', 'c-1')).toBe(true); // optimistic

    answer({ saved: true, limit_reached: false, saved_item_id: 's-1', limits: limits() });
    await expect(done).resolves.toBe(true);
    expect(mockTrack).toHaveBeenCalledWith('item_saved', { item_type: 'card', item_id: 'c-1' });
  });

  it('rolls back and shows the limit message at the free limit (FR-021)', async () => {
    const full = limits({ saves_used: 20 });
    mockApi.toggleSaveRpc.mockResolvedValue({
      saved: false,
      limit_reached: true,
      saved_item_id: null,
      limits: full,
    });

    await expect(store.toggleSave('piece', 'p-21')).resolves.toBe(false);

    const s = store.getStash();
    expect(store.isSaved(s, 'piece', 'p-21')).toBe(false);
    expect(s.limit).toEqual({ kind: 'saves', limits: full });
    expect(mockTrack).toHaveBeenCalledWith('save_limit_reached', {
      limit_type: 'saves',
      limit: 20,
    });
    expect(mockTrack).not.toHaveBeenCalledWith('item_saved', expect.anything());

    store.dismissLimit();
    expect(store.getStash().limit).toBeNull();
  });

  it('rolls back and explains when the request fails', async () => {
    mockApi.toggleSaveRpc.mockRejectedValue(new Error('offline'));

    await expect(store.toggleSave('piece', 'p-1')).resolves.toBe(false);

    expect(store.isSaved(store.getStash(), 'piece', 'p-1')).toBe(false);
    expect(store.getStash().error).toMatch(/connection/);
  });

  it('keeps an in-flight save when the Stash reloads underneath it', async () => {
    let answer!: (r: ToggleResult) => void;
    mockApi.toggleSaveRpc.mockReturnValue(new Promise((r) => (answer = r)));

    const done = store.toggleSave('card', 'c-2');
    await store.loadStash(); // server copy doesn't have it yet
    expect(store.isSaved(store.getStash(), 'card', 'c-2')).toBe(true);

    answer({ saved: true, limit_reached: false, saved_item_id: 's-2', limits: limits() });
    await done;
  });
});

describe('createCollection', () => {
  it('reports the collection limit without creating anything', async () => {
    const full = limits({ collections_used: 1 });
    mockApi.createCollectionRpc.mockResolvedValue({
      collection_id: null,
      limit_reached: true,
      limits: full,
    });

    await expect(store.createCollection('Second')).resolves.toBeNull();

    expect(store.getStash().limit).toEqual({ kind: 'collections', limits: full });
    expect(mockTrack).toHaveBeenCalledWith('save_limit_reached', {
      limit_type: 'collections',
      limit: 1,
    });
  });
});

describe('downloads reconciliation (FR-045)', () => {
  it('reports unpublished pieces so their downloads are removed', async () => {
    mockApi.fetchStash.mockResolvedValue({
      ...emptyStash,
      items: [
        {
          saved_item_id: 's1',
          item_type: 'piece',
          item_id: 'p1',
          saved_at: '',
          available: true,
          piece: null,
          card: null,
          collection_ids: [],
        },
        {
          saved_item_id: 's2',
          item_type: 'piece',
          item_id: 'p2',
          saved_at: '',
          available: false,
          piece: null,
          card: null,
          collection_ids: [],
        },
        {
          saved_item_id: 's3',
          item_type: 'card',
          item_id: 'c1',
          saved_at: '',
          available: false,
          piece: null,
          card: null,
          collection_ids: [],
        },
      ],
    });
    await store.loadStash();
    expect(mockReconcile).toHaveBeenCalledWith([
      { piece_id: 'p1', available: true },
      { piece_id: 'p2', available: false },
    ]);
  });
});
