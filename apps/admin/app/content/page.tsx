import { CONTENT_STATUSES, type ContentStatus } from '@insightvault/shared';
import Link from 'next/link';

import { StatusBadge } from '@/components/status-badge';
import { createClient } from '@/lib/supabase/server';

const dateFmt = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

/** T028: content list with status filters. */
export default async function ContentListPage(props: PageProps<'/content'>) {
  const { status: raw } = await props.searchParams;
  const status = CONTENT_STATUSES.includes(raw as ContentStatus) ? (raw as ContentStatus) : null;

  const supabase = await createClient();
  let query = supabase
    .from('content_pieces')
    .select(
      'id, title, slug, status, tier, updated_at, publish_at, ai_assisted, piece_goals(is_primary, goals(name))',
    )
    .order('updated_at', { ascending: false })
    .limit(200);
  if (status) query = query.eq('status', status);
  const { data: pieces, error } = await query;

  return (
    <main className="page">
      <div className="page-head">
        <h1>Content</h1>
        <Link href="/content/new" className="btn btn-primary">
          New piece
        </Link>
      </div>

      <nav className="filters" aria-label="Filter by status">
        <Link href="/content" aria-current={status === null ? 'page' : undefined}>
          All
        </Link>
        {CONTENT_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/content?status=${s}`}
            aria-current={status === s ? 'page' : undefined}
          >
            <StatusBadge status={s} plain />
          </Link>
        ))}
      </nav>

      {error && <p className="banner banner-error">Could not load content: {error.message}</p>}

      {pieces && pieces.length === 0 && (
        <p className="muted">No pieces{status ? ' with this status' : ''} yet.</p>
      )}

      {pieces && pieces.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Title</th>
              <th scope="col">Status</th>
              <th scope="col">Primary goal</th>
              <th scope="col">Tier</th>
              <th scope="col">Updated</th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {pieces.map((p) => {
              const primary = p.piece_goals.find((g) => g.is_primary)?.goals?.name ?? '—';
              return (
                <tr key={p.id}>
                  <td>
                    <Link href={`/content/${p.id}/edit`}>{p.title || 'Untitled'}</Link>
                    <div className="hint mono">{p.slug}</div>
                    {p.ai_assisted && <div className="hint">AI-assisted</div>}
                  </td>
                  <td>
                    <StatusBadge status={p.status as ContentStatus} />
                    {p.status === 'scheduled' && p.publish_at && (
                      <div className="hint">{dateFmt.format(new Date(p.publish_at))}</div>
                    )}
                  </td>
                  <td>{primary}</td>
                  <td>{p.tier === 'premium' ? 'Premium' : 'Free'}</td>
                  <td>{dateFmt.format(new Date(p.updated_at))}</td>
                  <td>
                    <Link href={`/content/${p.id}/preview`}>Preview</Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </main>
  );
}
