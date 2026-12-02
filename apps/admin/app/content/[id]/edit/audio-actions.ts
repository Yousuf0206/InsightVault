'use server';

import { NARRATOR_TYPES, type NarratorType } from '@insightvault/shared';
import { refresh } from 'next/cache';

import { requireEditor } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export interface AudioResult {
  ok: boolean;
  message: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function addAudioAsset(
  pieceId: string,
  storagePath: string,
  durationSec: number,
  narratorType: NarratorType,
): Promise<AudioResult> {
  await requireEditor();
  if (!UUID.test(pieceId) || !storagePath.startsWith(`${pieceId}/`)) {
    return { ok: false, message: 'Invalid audio path.' };
  }
  if (!Number.isInteger(durationSec) || durationSec <= 0)
    return { ok: false, message: 'Invalid duration.' };
  if (!NARRATOR_TYPES.includes(narratorType))
    return { ok: false, message: 'Invalid narrator type.' };

  const supabase = await createClient();
  const { error } = await supabase.from('audio_assets').insert({
    piece_id: pieceId,
    storage_path: storagePath,
    duration_sec: durationSec,
    narrator_type: narratorType,
  });
  if (error) return { ok: false, message: error.message };
  refresh();
  return { ok: true, message: 'Audio added.' };
}

export async function removeAudioAsset(assetId: string): Promise<AudioResult> {
  await requireEditor();
  const supabase = await createClient();
  const { error } = await supabase.from('audio_assets').delete().eq('id', assetId);
  if (error) return { ok: false, message: error.message };
  refresh();
  return { ok: true, message: 'Audio removed.' };
}
