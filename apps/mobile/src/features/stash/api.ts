// Stash API (T066, T069, T070). Limits are enforced on the server (toggle_save,
// create_collection); rename, delete and collection membership go through RLS.
import { supabase } from '@/services/supabase';
import type { ReaderPiece } from '@/starter-content';

export type SavedItemType = 'piece' | 'card';

export interface StashLimits {
  premium: boolean;
  saves_used: number;
  /** null = unlimited (Premium) */
  saves_limit: number | null;
  collections_used: number;
  collections_limit: number | null;
}

export interface StashItem {
  saved_item_id: string;
  item_type: SavedItemType;
  item_id: string;
  saved_at: string;
  /** false when the piece was unpublished or the card removed (FR-022) */
  available: boolean;
  piece: {
    id: string;
    title: string;
    source: ReaderPiece['source'];
    hook: string | null;
    one_liner: string | null;
    est_minutes: number | null;
  } | null;
  card: { title: string; body: string } | null;
  collection_ids: string[];
}

export interface StashCollection {
  id: string;
  name: string;
  created_at: string;
  item_count: number;
}

export interface Stash {
  items: StashItem[];
  collections: StashCollection[];
  limits: StashLimits;
}

export interface ToggleResult {
  saved: boolean;
  limit_reached: boolean;
  saved_item_id: string | null;
  limits: StashLimits;
}

export interface CreateCollectionResult {
  collection_id: string | null;
  limit_reached: boolean;
  limits: StashLimits;
}

function check<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export const fetchStash = async () => check<Stash>(await supabase.rpc('get_stash'));

export const toggleSaveRpc = async (type: SavedItemType, id: string) =>
  check<ToggleResult>(await supabase.rpc('toggle_save', { p_item_type: type, p_item_id: id }));

export const createCollectionRpc = async (name: string) =>
  check<CreateCollectionResult>(await supabase.rpc('create_collection', { p_name: name }));

export async function renameCollectionRow(id: string, name: string): Promise<void> {
  check(await supabase.from('collections').update({ name: name.trim() }).eq('id', id));
}

export async function deleteCollectionRow(id: string): Promise<void> {
  check(await supabase.from('collections').delete().eq('id', id));
}

export async function addToCollectionRow(collectionId: string, savedItemId: string) {
  check(
    await supabase
      .from('collection_items')
      .upsert(
        { collection_id: collectionId, saved_item_id: savedItemId },
        { ignoreDuplicates: true },
      ),
  );
}

export async function removeFromCollectionRow(collectionId: string, savedItemId: string) {
  check(
    await supabase
      .from('collection_items')
      .delete()
      .eq('collection_id', collectionId)
      .eq('saved_item_id', savedItemId),
  );
}

/** Any published piece (get_reader_piece); `locked` means only the Premium preview came back. */
export const fetchReaderPiece = async (pieceId: string) =>
  check<ReaderPiece & { id: string; locked: boolean }>(
    await supabase.rpc('get_reader_piece', { p_piece_id: pieceId }),
  );
