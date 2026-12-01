/**
 * Captured once, synchronously, BEFORE supabase-js consumes and clears the URL hash.
 * Invite / recovery emails may land on any path (e.g. the site root) depending on the project's redirect settings.
 */
export interface AuthLinkInfo { type: 'invite' | 'recovery' | 'signup' | 'magiclink' | 'email_change' | null; error: string | null }

export function parseAuthLink(hash: string, search: string): AuthLinkInfo {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const q = new URLSearchParams(search);
  const rawType = params.get('type') ?? q.get('type');
  const type = (['invite', 'recovery', 'signup', 'magiclink', 'email_change'] as const).find((t) => t === rawType) ?? null;
  const code = params.get('error_code') ?? q.get('error_code');
  const error = code ?? params.get('error') ?? q.get('error');
  return { type, error };
}

export const INITIAL_AUTH_LINK: AuthLinkInfo =
  typeof window === 'undefined' ? { type: null, error: null } : parseAuthLink(window.location.hash, window.location.search);
