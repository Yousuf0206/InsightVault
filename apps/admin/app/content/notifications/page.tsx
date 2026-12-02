import Link from 'next/link';
import { refresh } from 'next/cache';

import { requireEditor } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

const dateFmt = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

async function markAllRead() {
  'use server';
  const editor = await requireEditor();
  const supabase = await createClient();
  await supabase
    .from('cms_notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', editor.id)
    .is('read_at', null);
  refresh();
}

/** FR-017: editors see why a scheduled piece didn't publish, and requested changes. */
export default async function NotificationsPage() {
  await requireEditor();
  const supabase = await createClient();
  const { data: items } = await supabase
    .from('cms_notifications')
    .select('id, message, created_at, read_at, piece_id')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <main className="page">
      <div className="page-head">
        <h1>Notifications</h1>
        <form action={markAllRead}>
          <button type="submit" className="btn btn-small">
            Mark all as read
          </button>
        </form>
      </div>
      {!items?.length && <p className="muted">Nothing here yet.</p>}
      <ul className="stack" style={{ listStyle: 'none', padding: 0 }}>
        {items?.map((n) => (
          <li key={n.id} className="card">
            <p style={{ fontWeight: n.read_at ? 400 : 700 }}>{n.message}</p>
            <p className="hint">
              {dateFmt.format(new Date(n.created_at))}
              {n.piece_id && (
                <>
                  {' · '}
                  <Link href={`/content/${n.piece_id}/edit`}>Open piece</Link>
                </>
              )}
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}
