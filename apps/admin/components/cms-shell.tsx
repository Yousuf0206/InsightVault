import Link from 'next/link';
import type { ReactNode } from 'react';

import { signOut } from '@/app/(auth)/login/actions';
import { canReview, type Editor } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

/** Header + nav for signed-in editors. Shows unread CMS notifications (FR-017). */
export async function CmsShell({ editor, children }: { editor: Editor; children: ReactNode }) {
  const supabase = await createClient();
  const { count } = await supabase
    .from('cms_notifications')
    .select('id', { count: 'exact', head: true })
    .is('read_at', null);

  return (
    <>
      <header className="shell-header">
        <Link href="/content" className="brand">
          InsightVault CMS
        </Link>
        <nav className="shell-nav" aria-label="Main">
          <Link href="/content">Content</Link>
          {canReview(editor.role) && <Link href="/review">Review queue</Link>}
          <Link href="/content/notifications">Notifications{count ? ` (${count})` : ''}</Link>
        </nav>
        <div className="shell-user">
          <span>
            {editor.email} · {editor.role}
          </span>
          <form action={signOut}>
            <button type="submit" className="btn btn-small">
              Sign out
            </button>
          </form>
        </div>
      </header>
      {children}
    </>
  );
}
