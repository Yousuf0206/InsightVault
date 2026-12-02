'use server';

import { refresh } from 'next/cache';

import { requireEditor } from '@/lib/auth';
import type { FieldError, PieceDraft } from '@/lib/content';
import { createClient } from '@/lib/supabase/server';

export interface ActionResult {
  ok: boolean;
  message: string;
  /** Field errors from publish_errors(); paths match the editor's fields. */
  errors: FieldError[];
  id?: string;
}

const fail = (message: string, errors: FieldError[] = []): ActionResult => ({
  ok: false,
  message,
  errors,
});

async function serverErrors(id: string, includeReview: boolean): Promise<FieldError[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('publish_errors', {
    p_piece_id: id,
    p_include_review: includeReview,
  });
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** Saves the draft (T029). New pieces get the current editor as author. */
export async function savePiece(id: string | null, draft: PieceDraft): Promise<ActionResult> {
  await requireEditor();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('save_piece', {
    p_piece_id: id as string, // null creates a new piece
    p: draft as never,
  });
  if (error) {
    if (error.code === '23505')
      return fail('Another piece already uses this slug.', [
        { path: 'slug', message: 'Slug is already in use' },
      ]);
    if (error.code === '55000') return fail(error.message);
    return fail(`Could not save: ${error.message}`);
  }
  const savedId = data as string;
  refresh();
  return { ok: true, message: 'Saved.', errors: await serverErrors(savedId, false), id: savedId };
}

async function setStatus(
  id: string,
  update: { status: string; publish_at?: string | null },
  check: 'template' | 'full' | null,
  success: string,
): Promise<ActionResult> {
  await requireEditor();
  if (check) {
    const errors = await serverErrors(id, check === 'full');
    if (errors.length > 0) return fail('Fix the highlighted problems first.', errors);
  }
  const supabase = await createClient();
  const { error } = await supabase.from('content_pieces').update(update).eq('id', id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true, message: success, errors: [] };
}

/** Writer → reviewer. Needs a template-valid piece (FR-013). */
export async function submitForReview(id: string, draft: PieceDraft): Promise<ActionResult> {
  const saved = await savePiece(id, draft);
  if (!saved.ok) return saved;
  return setStatus(id, { status: 'in_review' }, 'template', 'Submitted for review.');
}

/** T035: publish now. Needs validation + approval of the current version (FR-013..FR-015). */
export async function publishNow(id: string): Promise<ActionResult> {
  return setStatus(id, { status: 'published' }, 'full', 'Published.');
}

/** T035: schedule. Re-checked by pg_cron at publish_at (FR-017). */
export async function schedulePiece(id: string, publishAtIso: string): Promise<ActionResult> {
  const at = new Date(publishAtIso);
  if (Number.isNaN(at.getTime())) return fail('Choose a valid date and time.');
  if (at.getTime() <= Date.now() + 60_000) return fail('Choose a time at least a minute from now.');
  return setStatus(
    id,
    { status: 'scheduled', publish_at: at.toISOString() },
    'full',
    `Scheduled for ${at.toLocaleString('en-GB')}.`,
  );
}

export async function cancelSchedule(id: string): Promise<ActionResult> {
  return setStatus(id, { status: 'approved', publish_at: null }, 'full', 'Schedule cancelled.');
}

/** T035: removes the piece from Today, Discover and search; stays in users' Stash (FR-022). */
export async function unpublish(id: string): Promise<ActionResult> {
  return setStatus(id, { status: 'unpublished' }, null, 'Unpublished.');
}
