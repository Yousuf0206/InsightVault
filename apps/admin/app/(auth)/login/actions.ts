'use server';

import { redirect } from 'next/navigation';

import { createClient } from '@/lib/supabase/server';

export interface SignInState {
  error: string | null;
}

/** T027: email + password sign-in for editors. Role is checked on every CMS page. */
export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!email || !password) return { error: 'Enter your email and password.' };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  // Same message for unknown email and wrong password.
  if (error || !data.user) return { error: 'Email or password is incorrect.' };

  const { data: editor } = await supabase
    .from('editors')
    .select('role')
    .eq('user_id', data.user.id)
    .maybeSingle();
  if (!editor) {
    await supabase.auth.signOut();
    return { error: 'This account does not have CMS access.' };
  }

  redirect('/content');
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
