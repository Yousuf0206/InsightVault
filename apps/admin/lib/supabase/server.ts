import 'server-only';

import type { Database } from '@insightvault/shared';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { connection } from 'next/server';

import { supabaseEnv } from './env';

/**
 * Supabase client for Server Components and Server Actions, acting as the signed-in editor.
 * RLS applies: never use a secret/service key here.
 */
export async function createClient() {
  // Session checks read the clock (token expiry). Run them only at request time, never while
  // Next.js prerenders a shell (Cache Components).
  await connection();
  const cookieStore = await cookies();
  const { url, key } = supabaseEnv();
  return createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components can't set cookies; proxy.ts refreshes the session instead.
        }
      },
    },
  });
}
