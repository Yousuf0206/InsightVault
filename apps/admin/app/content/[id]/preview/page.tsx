import Link from 'next/link';
import { notFound } from 'next/navigation';

import { PhonePreviews } from '@/components/phone-preview';
import { StatusBadge } from '@/components/status-badge';
import { requireEditor } from '@/lib/auth';
import { toDraft, type PiecePayload } from '@/lib/content';
import { createClient } from '@/lib/supabase/server';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** T037: mobile-size preview of the saved version, in both Cards and Summary form. */
export default async function PreviewPage(props: PageProps<'/content/[id]/preview'>) {
  await requireEditor();
  const { id } = await props.params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data } = await supabase.rpc('get_piece_payload', { p_piece_id: id });
  const payload = data as PiecePayload | null;
  if (!payload) notFound();

  return (
    <main className="page" style={{ maxWidth: 1280 }}>
      <div className="page-head">
        <div className="row">
          <h1>Preview: {payload.title || 'Untitled'}</h1>
          <StatusBadge status={payload.status} />
        </div>
        <Link href={`/content/${id}/edit`}>Back to editor</Link>
      </div>
      <p className="muted">Shows the last saved version. Save in the editor to update it.</p>
      <PhonePreviews draft={toDraft(payload)} />
    </main>
  );
}
