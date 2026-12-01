import type { ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { useAdminAccess } from './AdminContext';
import type { Permission } from './permissions';

/** Route-level guard: renders the page only when the signed-in staff member holds the module (the database enforces the same rule via RLS/RPC). */
export function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { can } = useAdminAccess();
  if (!can(permission)) {
    return (
      <>
        <PageHeader title="Access not granted" />
        <Card><EmptyState icon={<ShieldAlert className="h-6 w-6" aria-hidden />} title="You do not have access to this section" description="Ask a super admin to grant you this module if you need it." /></Card>
      </>
    );
  }
  return <>{children}</>;
}
