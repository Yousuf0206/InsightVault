import Link from 'next/link';

import { requireEditor } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

const dateFmt = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

/** T034: review queue for ALL pieces in review (FR-014). Authors can't review their own. */
export default async function ReviewQueuePage() {
  const editor = await requireEditor(['reviewer', 'admin']);
  const supabase = await createClient();
  const { data: pieces, error } = await supabase
    .from('content_pieces')
    .select('id, title, author_id, ai_assisted, content_updated_at')
    .eq('status', 'in_review')
    .order('content_updated_at', { ascending: true });

  return (
    <main className="page">
      <h1>Review queue</h1>
      <p className="muted">
        Every piece needs a second editor&apos;s approval before it can be published. AI-assisted
        pieces also need the accuracy and originality checks.
      </p>
      {error && <p className="banner banner-error">{error.message}</p>}
      {pieces?.length === 0 && <p className="muted">Nothing is waiting for review.</p>}
      {!!pieces?.length && (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Title</th>
              <th scope="col">Type</th>
              <th scope="col">Waiting since</th>
            </tr>
          </thead>
          <tbody>
            {pieces.map((p) => (
              <tr key={p.id}>
                <td>
                  {p.author_id === editor.id ? (
                    <>
                      {p.title}{' '}
                      <span className="hint">(your piece — another reviewer must approve it)</span>
                    </>
                  ) : (
                    <Link href={`/review/${p.id}`}>{p.title}</Link>
                  )}
                </td>
                <td>
                  {p.ai_assisted ? (
                    <span className="badge badge-in_review">AI-assisted</span>
                  ) : (
                    'Human-written'
                  )}
                </td>
                <td>{dateFmt.format(new Date(p.content_updated_at))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
