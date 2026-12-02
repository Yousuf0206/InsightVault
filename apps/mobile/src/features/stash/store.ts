// Stash state shared by Save buttons and the Stash tab (T067–T071).
// Saving is optimistic so the button confirms at once; the server decides limits, and a limit
// hit rolls the button back and shows the non-blocking limit message (T071).
import { useSyncExternalStore } from 'react';

import { track } from '@/services/analytics';

import {
  addToCollectionRow,
  createCollectionRpc,
  deleteCollectionRow,
  fetchStash,
  removeFromCollectionRow,
  renameCollectionRow,
  toggleSaveRpc,
  type SavedItemType,
  type Stash,
  type StashLimits,
} from './api';
import { reconcileWithStash } from '../offline/downloads';

export type LimitKind = 'saves' | 'collections';

export interface StashState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  stash: Stash | null;
  /** `${type}:${id}` of every saved item, including optimistic saves. */
  saved: ReadonlySet<string>;
  /** Set when a save or new collection hit the free limit; cleared by dismissLimit(). */
  limit: { kind: LimitKind; limits: StashLimits } | null;
  error: string | null;
}

const key = (type: SavedItemType, id: string) => `${type}:${id}`;

let state: StashState = { status: 'idle', stash: null, saved: new Set(), limit: null, error: null };
const listeners = new Set<() => void>();

function set(patch: Partial<StashState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

export const getStash = () => state;

export function useStash(): StashState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getStash,
    getStash,
  );
}

export const isSaved = (s: StashState, type: SavedItemType, id: string) =>
  s.saved.has(key(type, id));

const pending = new Set<string>();
let loading: Promise<void> | null = null;

export function loadStash(): Promise<void> {
  loading ??= (async () => {
    if (!state.stash) set({ status: 'loading' });
    try {
      const stash = await fetchStash();
      const saved = new Set(stash.items.map((i) => key(i.item_type, i.item_id)));
      // Keep optimistic changes that the server hasn't answered yet.
      for (const k of pending) {
        if (state.saved.has(k)) saved.add(k);
        else saved.delete(k);
      }
      set({ status: 'ready', stash, saved, error: null });
      // FR-045: unpublished pieces lose their offline download on this sync.
      void reconcileWithStash(
        stash.items
          .filter((i) => i.item_type === 'piece')
          .map((i) => ({ piece_id: i.piece?.id ?? i.item_id, available: i.available })),
      );
    } catch (e) {
      set({ status: state.stash ? 'ready' : 'error', error: message(e) });
    } finally {
      loading = null;
    }
  })();
  return loading;
}

/** Loads once; Save buttons call this so they know what is already saved. */
export function ensureStash(): void {
  if (state.status === 'idle') void loadStash();
}

/** Saves or unsaves. Resolves to the new saved state. */
export async function toggleSave(type: SavedItemType, id: string): Promise<boolean> {
  const k = key(type, id);
  if (pending.has(k)) return state.saved.has(k);
  const wasSaved = state.saved.has(k);
  const next = new Set(state.saved);
  if (wasSaved) next.delete(k);
  else next.add(k);
  pending.add(k);
  set({ saved: next, error: null });

  try {
    const res = await toggleSaveRpc(type, id);
    pending.delete(k);
    if (res.limit_reached) {
      rollback(k, wasSaved);
      set({ limit: { kind: 'saves', limits: res.limits } });
      track('save_limit_reached', { limit_type: 'saves', limit: res.limits.saves_limit ?? 0 });
      return false;
    }
    if (res.saved) track('item_saved', { item_type: type, item_id: id });
    void loadStash();
    return res.saved;
  } catch (e) {
    pending.delete(k);
    rollback(k, wasSaved);
    set({ error: 'Couldn’t update your Stash. Check your connection and try again.' });
    console.warn('[stash] toggle failed', message(e));
    return wasSaved;
  }
}

function rollback(k: string, wasSaved: boolean) {
  const saved = new Set(state.saved);
  if (wasSaved) saved.add(k);
  else saved.delete(k);
  set({ saved });
}

/** Creates a collection; resolves to its id, or null when the limit was hit. */
export async function createCollection(name: string): Promise<string | null> {
  const res = await createCollectionRpc(name);
  if (res.limit_reached) {
    set({ limit: { kind: 'collections', limits: res.limits } });
    track('save_limit_reached', {
      limit_type: 'collections',
      limit: res.limits.collections_limit ?? 0,
    });
    return null;
  }
  await loadStash();
  return res.collection_id;
}

export async function renameCollection(id: string, name: string): Promise<void> {
  await renameCollectionRow(id, name);
  await loadStash();
}

export async function deleteCollection(id: string): Promise<void> {
  await deleteCollectionRow(id);
  await loadStash();
}

export async function setInCollection(
  collectionId: string,
  savedItemId: string,
  inCollection: boolean,
): Promise<void> {
  if (inCollection) await addToCollectionRow(collectionId, savedItemId);
  else await removeFromCollectionRow(collectionId, savedItemId);
  await loadStash();
}

export const dismissLimit = () => set({ limit: null });

/** Forget everything (another user signed in, or the account was signed out). */
export function resetStash() {
  pending.clear();
  set({ status: 'idle', stash: null, saved: new Set(), limit: null, error: null });
}
export const clearStashError = () => set({ error: null });

function message(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}
