// Web build: no offline downloads (no SQLite / file system). Same API, everything a no-op.
import { useSyncExternalStore } from 'react';

import type { ReaderPiece } from '@/starter-content';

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

const state = {
  loaded: true,
  items: new Map<string, DownloadRecord>(),
  active: new Map<string, number>(),
};
export const getDownloads = () => state;
export const useDownloads = () =>
  useSyncExternalStore(
    () => () => undefined,
    () => state,
    () => state,
  );
export const estimateBytes = (s: number | null) => Math.ceil((s ?? 0) * 16_000 * 1.2) + 200_000;
export const hasRoomFor = () => true;
export const loadDownloads = async () => undefined;
export async function downloadPiece(_pieceId: string): Promise<DownloadRecord> {
  throw new DownloadError('Downloads are available in the iOS and Android apps.', 'unavailable');
}
export const removeDownload = async (_pieceId: string) => undefined;
export const removeAllDownloads = async () => undefined;
export const getDownloadedPiece = async (
  _pieceId: string,
): Promise<(ReaderPiece & { id: string }) | null> => null;
export const getDownloadedAudio = (_pieceId: string): DownloadRecord | null => null;
export const reconcileWithStash = async (
  _items: { piece_id: string | null; available: boolean }[],
) => undefined;
export const startDownloadsSync = () => () => undefined;
