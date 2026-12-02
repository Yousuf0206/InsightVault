// Current account state for Settings (T092): guest or signed in, and with what.
import type { User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';

import { supabase } from '@/services/supabase';

export interface AccountInfo {
  /** 'none': no session yet (first launch was offline). */
  kind: 'none' | 'guest' | 'account';
  userId: string | null;
  email: string | null;
  providers: string[];
}

export function describeUser(user: User | null | undefined): AccountInfo {
  if (!user) return { kind: 'none', userId: null, email: null, providers: [] };
  const providers = (user.identities ?? []).map((i) => i.provider).filter((p) => p !== 'anonymous');
  return {
    kind: user.is_anonymous ? 'guest' : 'account',
    userId: user.id,
    email: user.is_anonymous ? null : (user.email ?? null),
    providers,
  };
}

export function useAccount(): AccountInfo {
  const [info, setInfo] = useState<AccountInfo>(() => describeUser(null));
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setInfo(describeUser(data.session?.user));
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setInfo(describeUser(session?.user));
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return info;
}
