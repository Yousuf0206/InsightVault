import 'server-only';

import type { EditorRole } from '@insightvault/shared';
import { redirect } from 'next/navigation';

import { createClient } from './supabase/server';

export interface Editor {
  id: string;
  email: string;
  role: EditorRole;
}

/**
 * T027: the signed-in editor, or a redirect to /login. Users without an `editors` row
 * (including app users) are signed out and sent back with an error.
 * Call in every CMS page and server action: the proxy only refreshes sessions.
 */
export async function requireEditor(roles?: readonly EditorRole[]): Promise<Editor> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect('/login');

  const { data: row } = await supabase
    .from('editors')
    .select('role')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (!row) {
    await supabase.auth.signOut();
    redirect('/login?error=not-an-editor');
  }

  const editor: Editor = {
    id: data.user.id,
    email: data.user.email ?? '',
    role: row.role as EditorRole,
  };
  if (roles && !roles.includes(editor.role)) redirect('/content?error=forbidden');
  return editor;
}

export const canReview = (role: EditorRole) => role === 'reviewer' || role === 'admin';
