/** Public Supabase settings (safe for the browser). See apps/admin/.env.example. */
export function supabaseEnv(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // Accepts a legacy anon key or a publishable key; both are client-safe.
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Copy apps/admin/.env.example to apps/admin/.env.local.',
    );
  }
  return { url, key };
}
