import { notFound } from 'next/navigation';

import { requireEditor } from '@/lib/auth';
import { toDraft, type FieldError, type PiecePayload } from '@/lib/content';
import { createClient } from '@/lib/supabase/server';

import { PieceEditor } from './piece-editor';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditPiecePage(props: PageProps<'/content/[id]/edit'>) {
  await requireEditor();
  const { id } = await props.params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data } = await supabase.rpc('get_piece_payload', { p_piece_id: id });
  const payload = data as PiecePayload | null;
  if (!payload) notFound();

  const { data: errors } = await supabase.rpc('publish_errors', {
    p_piece_id: id,
    p_include_review: true,
  });

  return (
    <main className="page" style={{ maxWidth: 1280 }}>
      <PieceEditor
        id={id}
        initial={toDraft(payload)}
        status={payload.status}
        publishAt={payload.publishAt}
        audio={payload.audio}
        serverErrors={(errors ?? []) as FieldError[]}
      />
    </main>
  );
}
