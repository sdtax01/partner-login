import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { supabase, select } from '@/lib/api';
import type { Profile } from '@/lib/types';
import { AuthContext, type AuthStatus, type AuthValue } from './context';

type ProfileState = { userId: string; profile: Profile | null; error: unknown } | null;

/** Session + profile gate. Roles and status come ONLY from profiles (enforced by RLS); the UI just reflects them. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [ps, setPs] = useState<ProfileState>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session);
      setSessionLoaded(true);
    }).catch(() => { if (alive) setSessionLoaded(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // never call supabase from inside this callback (deadlock risk): only set state
      setSession(s);
      setSessionLoaded(true);
      if (event === 'SIGNED_OUT') { setPs(null); qc.clear(); }
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [qc]);

  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    select<Profile | null>(supabase.from('profiles').select('*').eq('id', userId).maybeSingle())
      .then((profile) => { if (alive) setPs({ userId, profile, error: null }); })
      .catch((error) => { if (alive) setPs({ userId, profile: null, error }); });
    return () => { alive = false; };
  }, [userId, nonce]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    qc.clear();
  }, [qc]);
  const refreshProfile = useCallback(async () => { setNonce((n) => n + 1); }, []);

  const value = useMemo<AuthValue>(() => {
    const current = ps && ps.userId === userId ? ps : null;
    let status: AuthStatus;
    if (!sessionLoaded) status = 'loading';
    else if (!session) status = 'signed_out';
    else if (!current) status = 'loading';
    else if (current.error) status = 'profile_error';
    else if (!current.profile) status = 'no_profile';
    else if (current.profile.status === 'suspended') status = 'suspended';
    else status = 'ready';
    const profile = current?.profile ?? null;
    return {
      session, user: session?.user ?? null, profile, role: profile?.role ?? null, status,
      loading: status === 'loading', error: current?.error ?? null, signOut, refreshProfile,
    };
  }, [session, sessionLoaded, ps, userId, signOut, refreshProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
