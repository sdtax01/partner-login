import { useMemo } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { useAuth } from '@/auth/context';
import { FullPageSpinner } from '@/auth/screens';
import { ErrorState } from '@/components/ui/EmptyState';
import { useRealtimeInvalidate } from '@/hooks/useRealtime';
import { AdminContext, makeAccess } from './AdminContext';
import { ak, useOwnModules } from './api';
import { adminModules } from './modules';
import { buildNav } from './permissions';

/** Admin portal frame: resolves the caller's module grants, builds the sidebar from the registry, keeps data live. */
export function AdminLayout() {
  const { role } = useAuth();
  const isSuper = role === 'super_admin';
  const mods = useOwnModules(!isSuper);
  const access = useMemo(() => makeAccess(role, mods.data ?? []), [role, mods.data]);
  const nav = useMemo(() => buildNav(adminModules, access), [access]);

  useRealtimeInvalidate('admin-live', [
    { table: 'partner_applications', keys: [ak.applications, ak.dashboard] },
    { table: 'partners', keys: [ak.partners, ak.dashboard] },
    { table: 'clients', keys: [ak.clients, ak.partners, ak.dashboard] },
    { table: 'duplicate_flags', keys: [ak.duplicates, ak.dashboard] },
    { table: 'follow_up_tasks', keys: [ak.followups, ak.dashboard] },
    { table: 'services', keys: [ak.services] },
    { table: 'staff_permissions', keys: [ak.staff, ['a', 'self']] },
  ], isSuper || mods.isSuccess);

  if (!isSuper && mods.isPending) return <FullPageSpinner label="Loading your admin workspace" />;
  if (!isSuper && mods.isError) return <div className="grid min-h-screen place-items-center bg-canvas"><ErrorState error={mods.error} onRetry={() => void mods.refetch()} title="We could not load your permissions" /></div>;

  return (
    <AdminContext.Provider value={access}>
      <AppShell nav={nav} portalLabel="Admin Portal" notificationsPath="/admin" />
    </AdminContext.Provider>
  );
}
