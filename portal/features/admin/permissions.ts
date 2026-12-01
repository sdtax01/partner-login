import type { NavGroup, NavItem } from '@/components/layout/nav';
import type { Role } from '@/lib/types';

/** Mirrors the CHECK constraint on staff_permissions.module (0001_core.sql). */
export const STAFF_MODULES = ['applications', 'crm', 'followups', 'services', 'collections', 'commissions', 'analytics', 'reports', 'automation', 'support'] as const;
export type StaffModule = (typeof STAFF_MODULES)[number];

/**
 * What a route/action requires:
 *  - a StaffModule: super admin, or staff who were granted that module (mirrors SQL app.can(module))
 *  - 'super_admin': super admin only (mirrors SQL app.is_admin())
 *  - 'any_staff': any active staff or super admin (mirrors SQL app.is_staff())
 */
export type Permission = StaffModule | 'super_admin' | 'any_staff';

export const MODULE_LABEL: Record<StaffModule, { label: string; help: string }> = {
  applications: { label: 'Partner applications', help: 'View applications and reject them. Approval stays with super admins.' },
  crm: { label: 'CRM and leads', help: 'All clients, ownership changes, duplicates, onboarding approval, lead pipeline.' },
  followups: { label: 'Follow-ups', help: 'View all follow-up tasks and complete them.' },
  services: { label: 'Service catalogue', help: 'Create and edit services, switch them on or off.' },
  collections: { label: 'Collections', help: 'Invoices and payment records.' },
  commissions: { label: 'Commissions', help: 'Commission entries, approvals and payouts.' },
  analytics: { label: 'Website analytics', help: 'Website visitors, sources and funnels.' },
  reports: { label: 'Reports', help: 'Business reports and exports.' },
  automation: { label: 'Automation', help: 'Automation rules, executions and the message outbox.' },
  support: { label: 'Partner support', help: 'Reply to partner support requests.' },
};

export interface AccessSubject { role: Role | null | undefined; modules: readonly string[] }

export function hasPermission(subject: AccessSubject, permission: Permission): boolean {
  if (subject.role === 'super_admin') return true;
  if (subject.role !== 'staff') return false;
  if (permission === 'any_staff') return true;
  if (permission === 'super_admin') return false;
  return subject.modules.includes(permission);
}

export const filterByPermission = <T extends { permission: Permission }>(items: readonly T[], subject: AccessSubject): T[] =>
  items.filter((i) => hasPermission(subject, i.permission));

export interface NavSource { path: string; label: string; icon: NavItem['icon']; permission: Permission; group?: string }

export const adminHref = (path: string) => (path ? `/admin/${path}` : '/admin');

/** Builds sidebar groups from the registry: hidden (not merely disabled) when the subject lacks the permission; empty groups vanish. */
export function buildNav(modules: readonly NavSource[], subject: AccessSubject): NavGroup[] {
  const groups: NavGroup[] = [];
  for (const m of filterByPermission(modules, subject)) {
    let g = groups.find((x) => x.label === m.group);
    if (!g) { g = { label: m.group, items: [] }; groups.push(g); }
    g.items.push({ to: adminHref(m.path), label: m.label, icon: m.icon, end: m.path === '' });
  }
  return groups;
}
