import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { Role } from '@/lib/types';
import { useAuth } from './context';
import { homeFor, resolveAccess } from './access';
import { FullPageSpinner, NoProfileScreen, ProfileErrorScreen, SuspendedScreen } from './screens';

/** Layout-route guard. Renders <Outlet/> only for an active profile with an allowed role; otherwise the right screen/redirect. */
export function RequireRole({ allow }: { allow?: readonly Role[] }) {
  const auth = useAuth();
  const loc = useLocation();
  const a = resolveAccess(auth, allow);
  switch (a.kind) {
    case 'loading': return <FullPageSpinner label="Checking your access" />;
    case 'login': return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
    case 'error': return <ProfileErrorScreen />;
    case 'no_profile': return <NoProfileScreen />;
    case 'suspended': return <SuspendedScreen />;
    case 'redirect': return <Navigate to={a.to} replace />;
    case 'allow': return <Outlet />;
  }
}

/** "/" : send each role to its own portal. */
export function HomeRedirect() {
  const auth = useAuth();
  const a = resolveAccess(auth);
  if (a.kind === 'allow') return <Navigate to={homeFor(auth.role)} replace />;
  return <RequireRole />;
}

/** Public-only pages (login, forgot password): signed-in users go home. */
export function PublicOnly({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  if (status === 'loading') return <FullPageSpinner />;
  if (status !== 'signed_out') return <Navigate to="/" replace />;
  return <>{children}</>;
}
