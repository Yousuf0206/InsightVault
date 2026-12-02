import Link from 'next/link';
import { notFound } from 'next/navigation';

import { PhonePreviews } from '@/components/phone-preview';
import { requireEditor } from '@/lib/auth';
import { toDraft, type PiecePayload } from '@/lib/content';
import { createClient } from '@/lib/supabase/server';

import { ReviewForm } from './review-form';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** T034: review one piece as it will appear, then complete the checklist. */
export default async function ReviewPiecePage(props: PageProps<'/review/[id]'>) {
  const editor = await requireEditor(['reviewer', 'admin']);
  const { id } = await props.params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data } = await supabase.rpc('get_piece_payload', { p_piece_id: id });
  const payload = data as PiecePayload | null;
  if (!payload) notFound();

  const blocked =
    payload.status !== 'in_review'
      ? 'This piece is not waiting for review.'
      : payload.authorId === editor.id
        ? 'You wrote this piece, so another reviewer must approve it.'
        : null;

  return (
    <main className="page" style={{ maxWidth: 1280 }}>
      <div className="page-head">
        <h1>Review: {payload.title}</h1>
        <Link href="/review">Back to queue</Link>
      </div>
      <div className="editor">
        <PhonePreviews draft={toDraft(payload)} />
        <aside className="editor-side">
          {blocked ? (
            <p className="banner">{blocked}</p>
          ) : (
            <ReviewForm
              pieceId={id}
              version={payload.contentUpdatedAt}
              aiAssisted={payload.aiAssisted}
            />
          )}
        </aside>
      </div>
    </main>
  );
}
