// T103–T105: offline downloads for Premium (FR-044, FR-045, US10).
//   * downloadPiece: text (the reader payload) into SQLite, audio into the app's documents folder,
//     with progress and a storage check before anything is written (US10 scenario 5).
//   * Offline opens use the downloaded copy only while Premium is known to be active (scenario 3).
//   * Removed when Premium ends (server-confirmed) or when get_stash reports the piece
//     unavailable (scenario 4, FR-045); manageable in Settings → Downloads.
import * as FS from 'expo-file-system/legacy';
import { useSyncExternalStore } from 'react';

import { getDb } from '@/db';
import { track } from '@/services/analytics';
import { supabase } from '@/services/supabase';
import type { ReaderPiece } from '@/starter-content';

import { canDownload, getPremium, isPremiumNow, onPremiumChange } from '../purchases/entitlements';

export interface DownloadRecord {
  pieceId: string;
  title: string;
  audioUri: string | null;
  audio: { duration_sec: number; narrator_type: string } | null;
  bytes: number;
  downloadedAt: number;
}

export class DownloadError extends Error {
  constructor(
    message: string,
    readonly kind: 'premium' | 'storage' | 'offline' | 'unavailable' | 'failed',
  ) {
    super(message);
  }
}

interface DownloadsState {
  loaded: boolean;
  items: Map<string, DownloadRecord>;
  /** pieceId → progress 0..1 for downloads in flight. */
  active: Map<string, number>;
}

let state: DownloadsState = { loaded: false, items: new Map(), active: new Map() };
const listeners = new Set<() => void>();
const set = (patch: Partial<DownloadsState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

export const getDownloads = () => state;
export function useDownloads(): DownloadsState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

const AUDIO_DIR = `${FS.documentDirectory ?? ''}downloads/`;
/** 128 kbps audio ≈ 16 KB/s, plus room for the text and a safety margin. */
const BYTES_PER_AUDIO_SECOND = 16_000;
const SAFETY_MARGIN_BYTES = 50 * 1024 * 1024;

/** Bytes needed for a piece (rounded up). Exported for tests and the storage warning. */
export function estimateBytes(audioSeconds: number | null): number {
  return Math.ceil((audioSeconds ?? 0) * BYTES_PER_AUDIO_SECOND * 1.2) + 200_000;
}

export function hasRoomFor(needed: number, free: number): boolean {
  return free >= needed + SAFETY_MARGIN_BYTES;
}

interface Row {
  piece_id: string;
  title: string | null;
  audio_uri: string | null;
  audio_meta: string | null;
  bytes: number;
  downloaded_at: number;
}

export async function loadDownloads(): Promise<void> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>('SELECT * FROM downloads ORDER BY downloaded_at DESC');
  const items = new Map<string, DownloadRecord>();
  for (const r of rows) {
    items.set(r.piece_id, {
      pieceId: r.piece_id,
      title: r.title ?? 'Untitled',
      audioUri: r.audio_uri,
      audio: r.audio_meta ? (JSON.parse(r.audio_meta) as DownloadRecord['audio']) : null,
      bytes: r.bytes,
      downloadedAt: r.downloaded_at,
    });
  }
  set({ loaded: true, items });
}

export async function downloadPiece(pieceId: string): Promise<DownloadRecord> {
  if (!canDownload(isPremiumNow())) {
    throw new DownloadError('Downloads are part of Premium.', 'premium');
  }
  if (state.active.has(pieceId)) throw new DownloadError('Already downloading', 'failed');
  set({ active: new Map(state.active).set(pieceId, 0) });

  let audioUri: string | null = null;
  try {
    const { data: piece, error } = await supabase.rpc('get_reader_piece', { p_piece_id: pieceId });
    if (error || !piece) {
      throw new DownloadError(
        error ? 'You’re offline. Connect to download.' : 'This piece isn’t available.',
        error ? 'offline' : 'unavailable',
      );
    }
    const reader = piece as unknown as ReaderPiece & {
      id: string;
      title: string;
      locked?: boolean;
    };
    if (reader.locked) throw new DownloadError('Downloads are part of Premium.', 'premium');

    const { data: audioInfo } = await supabase.rpc('get_audio', { p_piece_id: pieceId });
    const info = audioInfo as {
      allowed: boolean;
      audio: { path: string; duration_sec: number; narrator_type: string } | null;
    } | null;
    const audio = info?.allowed && info.audio ? info.audio : null;

    const needed = estimateBytes(audio?.duration_sec ?? null);
    const free = await FS.getFreeDiskStorageAsync();
    if (!hasRoomFor(needed, free)) {
      throw new DownloadError(
        `Not enough space. This piece needs about ${Math.ceil(needed / 1_000_000)} MB. ` +
          'Free up space or remove downloads in Settings → Downloads.',
        'storage',
      );
    }

    let bytes = JSON.stringify(reader).length;
    if (audio) {
      const { data: signed, error: urlError } = await supabase.storage
        .from('audio')
        .createSignedUrl(audio.path, 60 * 30);
      if (urlError || !signed)
        throw new DownloadError('Couldn’t start the audio download.', 'failed');
      await FS.makeDirectoryAsync(AUDIO_DIR, { intermediates: true }).catch(() => undefined);
      const ext = audio.path.split('.').pop()?.toLowerCase() ?? 'mp3';
      audioUri = `${AUDIO_DIR}${pieceId}.${ext}`;
      const task = FS.createDownloadResumable(signed.signedUrl, audioUri, {}, (p) => {
        if (p.totalBytesExpectedToWrite > 0) {
          const ratio = p.totalBytesWritten / p.totalBytesExpectedToWrite;
          set({ active: new Map(state.active).set(pieceId, Math.min(ratio, 0.99)) });
        }
      });
      const result = await task.downloadAsync();
      if (!result || result.status < 200 || result.status >= 300) {
        throw new DownloadError('The audio download failed. Please try again.', 'failed');
      }
      const fileInfo = await FS.getInfoAsync(audioUri);
      bytes += fileInfo.exists ? (fileInfo.size ?? 0) : 0;
    }

    const record: DownloadRecord = {
      pieceId,
      title: reader.title,
      audioUri,
      audio: audio
        ? { duration_sec: audio.duration_sec, narrator_type: audio.narrator_type }
        : null,
      bytes,
      downloadedAt: Date.now(),
    };
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        'INSERT OR REPLACE INTO cached_pieces (id, payload, fetched_at) VALUES (?, ?, ?)',
        pieceId,
        JSON.stringify(reader),
        record.downloadedAt,
      );
      await db.runAsync(
        `INSERT OR REPLACE INTO downloads (piece_id, title, audio_uri, audio_meta, bytes, downloaded_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        pieceId,
        record.title,
        audioUri,
        record.audio ? JSON.stringify(record.audio) : null,
        bytes,
        record.downloadedAt,
      );
    });
    set({ items: new Map(state.items).set(pieceId, record) });
    track('download_completed', { piece_id: pieceId, includes_audio: !!audioUri });
    return record;
  } catch (e) {
    if (audioUri) await FS.deleteAsync(audioUri, { idempotent: true }).catch(() => undefined);
    if (e instanceof DownloadError) throw e;
    console.warn('[downloads] failed', e instanceof Error ? e.message : e);
    throw new DownloadError('The download failed. Please try again.', 'failed');
  } finally {
    const active = new Map(state.active);
    active.delete(pieceId);
    set({ active });
  }
}

export async function removeDownload(pieceId: string): Promise<void> {
  const record = state.items.get(pieceId);
  const db = await getDb();
  const row = await db.getFirstAsync<{ audio_uri: string | null }>(
    'SELECT audio_uri FROM downloads WHERE piece_id = ?',
    pieceId,
  );
  const uri = record?.audioUri ?? row?.audio_uri ?? null;
  if (uri) await FS.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM downloads WHERE piece_id = ?', pieceId);
    await db.runAsync('DELETE FROM cached_pieces WHERE id = ?', pieceId);
  });
  const items = new Map(state.items);
  items.delete(pieceId);
  set({ items });
}

export async function removeAllDownloads(): Promise<void> {
  try {
    const db = await getDb();
    const rows = await db.getAllAsync<{ piece_id: string }>('SELECT piece_id FROM downloads');
    await db.withTransactionAsync(async () => {
      for (const r of rows) await db.runAsync('DELETE FROM cached_pieces WHERE id = ?', r.piece_id);
      await db.runAsync('DELETE FROM downloads');
    });
    await FS.deleteAsync(AUDIO_DIR, { idempotent: true }).catch(() => undefined);
  } catch (e) {
    console.warn('[downloads] remove all failed', e instanceof Error ? e.message : e);
  }
  set({ items: new Map() });
}

/** The downloaded text, only while Premium is known to be active (US10 scenario 3). */
export async function getDownloadedPiece(
  pieceId: string,
): Promise<(ReaderPiece & { id: string }) | null> {
  if (!state.items.has(pieceId) && state.loaded) return null;
  if (!isPremiumNow()) return null;
  const db = await getDb();
  const row = await db.getFirstAsync<{ payload: string }>(
    'SELECT c.payload FROM cached_pieces c JOIN downloads d ON d.piece_id = c.id WHERE c.id = ?',
    pieceId,
  );
  return row ? (JSON.parse(row.payload) as ReaderPiece & { id: string }) : null;
}

/** The downloaded audio file, only while Premium is known to be active. */
export function getDownloadedAudio(pieceId: string): DownloadRecord | null {
  const r = state.items.get(pieceId);
  return r?.audioUri && r.audio && isPremiumNow() ? r : null;
}

/** FR-045: drop downloads for pieces the server reports as no longer available. */
export async function reconcileWithStash(
  items: { piece_id: string | null; available: boolean }[],
): Promise<void> {
  const gone = new Set(items.filter((i) => !i.available && i.piece_id).map((i) => i.piece_id!));
  for (const id of gone) if (state.items.has(id)) await removeDownload(id);
}

/** Loads the index and removes everything once the server confirms Premium has ended. */
export function startDownloadsSync(): () => void {
  void loadDownloads().catch(() => undefined);
  const check = () => {
    const p = getPremium();
    if (p.verified && !isPremiumNow(p) && state.items.size > 0) void removeAllDownloads();
  };
  check();
  return onPremiumChange(check);
}
