import type { Role } from '@/lib/types';
import type { AuthValue } from './context';

export type Access =
  | { kind: 'loading' }
  | { kind: 'login' }
  | { kind: 'error' }
  | { kind: 'no_profile' }
  | { kind: 'suspended' }
  | { kind: 'redirect'; to: string }
  | { kind: 'allow' };

export const homeFor = (role: Role | null): string => (role === 'partner' ? '/partner' : role === 'staff' || role === 'super_admin' ? '/admin' : '/login');

/** Pure route-guard decision used by <RequireRole>. `allow` omitted = any signed-in, active profile. */
export function resolveAccess(auth: Pick<AuthValue, 'status' | 'role'>, allow?: readonly Role[]): Access {
  switch (auth.status) {
    case 'loading': return { kind: 'loading' };
    case 'signed_out': return { kind: 'login' };
    case 'profile_error': return { kind: 'error' };
    case 'no_profile': return { kind: 'no_profile' };
    case 'suspended': return { kind: 'suspended' };
  }
  if (allow && (!auth.role || !allow.includes(auth.role))) return { kind: 'redirect', to: homeFor(auth.role) };
  return { kind: 'allow' };
}
