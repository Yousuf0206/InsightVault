'use server';

import type { ReviewChecklist } from '@insightvault/shared';
import { redirect } from 'next/navigation';

import { requireEditor } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export interface ReviewResult {
  ok: boolean;
  message: string;
}

/**
 * T034: approve (writes a content_reviews row for the version shown and sets status approved)
 * or request changes (back to draft, author notified). Rules are enforced in submit_review().
 */
export async function submitReview(
  pieceId: string,
  expectedVersion: string,
  checklist: ReviewChecklist,
  approve: boolean,
  notes: string,
): Promise<ReviewResult> {
  await requireEditor(['reviewer', 'admin']);
  const supabase = await createClient();
  const { error } = await supabase.rpc('submit_review', {
    p_piece_id: pieceId,
    p_expected_version: expectedVersion,
    p_checklist: checklist as never,
    p_approve: approve,
    p_notes: notes.trim() || undefined,
  });
  if (error) return { ok: false, message: error.message };
  redirect('/review');
}
