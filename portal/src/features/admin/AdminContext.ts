import { createContext, useContext } from 'react';
import type { Role } from '@/lib/types';
import { hasPermission, type Permission } from './permissions';

export interface AdminAccess { role: Role | null; modules: readonly string[]; can: (p: Permission) => boolean; isSuperAdmin: boolean }

export const AdminContext = createContext<AdminAccess | null>(null);

export const makeAccess = (role: Role | null, modules: readonly string[]): AdminAccess => ({
  role, modules, can: (p) => hasPermission({ role, modules }, p), isSuperAdmin: role === 'super_admin',
});

export function useAdminAccess(): AdminAccess {
  const v = useContext(AdminContext);
  if (!v) throw new Error('useAdminAccess must be used inside <AdminLayout>');
  return v;
}
