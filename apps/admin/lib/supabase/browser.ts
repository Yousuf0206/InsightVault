'use client';

import type { Database } from '@insightvault/shared';
import { createBrowserClient } from '@supabase/ssr';

import { supabaseEnv } from './env';

/** Browser client, used only for direct uploads to Storage (audio, T036). */
export function createClient() {
  const { url, key } = supabaseEnv();
  return createBrowserClient<Database>(url, key);
}
