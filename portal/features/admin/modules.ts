import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { Activity, BarChart3, Bell, CalendarClock, ClipboardList, Cog, Inbox, LineChart, ScrollText, Workflow, HandCoins, KanbanSquare, LayoutDashboard, Network, Package, Receipt, Users } from 'lucide-react';
import type { NavSource } from './permissions';

export interface AdminModule extends NavSource {
  id: string;
  /** Extra route patterns (relative to /admin) that render the same page, e.g. a deep-linked detail drawer. */
  extraPaths?: string[];
  component: LazyExoticComponent<ComponentType>;
}

/**
 * The single source of truth for the admin portal: sidebar entries, routes and the permission each one needs.
 * Adding a module = one entry here. Navigation hides what the user may not open; routes are guarded again.
 */
export const adminModules: AdminModule[] = [
  { id: 'overview', path: '', label: 'Overview', icon: LayoutDashboard, permission: 'any_staff', component: lazy(() => import('./pages/OverviewPage')) },
  { id: 'applications', path: 'applications', label: 'Applications', icon: ClipboardList, permission: 'applications', group: 'Partners', extraPaths: ['applications/:applicationId'], component: lazy(() => import('./pages/ApplicationsPage')) },
  { id: 'partners', path: 'partners', label: 'Partner Network', icon: Network, permission: 'any_staff', group: 'Partners', extraPaths: ['partners/:partnerId'], component: lazy(() => import('./pages/NetworkPage')) },
  { id: 'crm', path: 'crm', label: 'CRM Clients', icon: Users, permission: 'crm', group: 'Clients', extraPaths: ['crm/:clientId'], component: lazy(() => import('./pages/ClientsPage')) },
  { id: 'enquiries', path: 'enquiries', label: 'Website Enquiries', icon: Inbox, permission: 'crm', group: 'Clients', component: lazy(() => import('./pages/EnquiriesPage')) },
  { id: 'pipeline', path: 'pipeline', label: 'Lead Pipeline', icon: KanbanSquare, permission: 'crm', group: 'Clients', component: lazy(() => import('./pages/PipelinePage')) },
  { id: 'followups', path: 'followups', label: 'Follow-ups', icon: CalendarClock, permission: 'followups', group: 'Clients', component: lazy(() => import('./pages/FollowUpsPage')) },
  { id: 'services', path: 'services', label: 'Service Catalogue', icon: Package, permission: 'services', group: 'Catalogue', component: lazy(() => import('./pages/ServicesPage')) },
  { id: 'collections', path: 'collections', label: 'Revenue & Collections', icon: Receipt, permission: 'collections', group: 'Finance', component: lazy(() => import('./finance/CollectionsPage')) },
  { id: 'commissions', path: 'commissions', label: 'Commissions & Payouts', icon: HandCoins, permission: 'commissions', group: 'Finance', component: lazy(() => import('./finance/CommissionsPage')) },
  { id: 'reports', path: 'reports', label: 'Reports & Exports', icon: BarChart3, permission: 'reports', group: 'Finance', component: lazy(() => import('./finance/ReportsPage')) },
  { id: 'analytics', path: 'analytics', label: 'Live Website Analytics', icon: Activity, permission: 'analytics', group: 'Insights', component: lazy(() => import('./insights/pages/AnalyticsPage')) },
  { id: 'bi', path: 'bi', label: 'Business Intelligence', icon: LineChart, permission: 'analytics', group: 'Insights', component: lazy(() => import('./insights/pages/BiPage')) },
  { id: 'automation', path: 'automation', label: 'Automation Centre', icon: Workflow, permission: 'automation', group: 'Operations', component: lazy(() => import('./insights/pages/AutomationPage')) },
  { id: 'inbox', path: 'inbox', label: 'Inbox & Announcements', icon: Bell, permission: 'any_staff', group: 'Operations', component: lazy(() => import('./insights/pages/InboxPage')) },
  { id: 'settings', path: 'settings', label: 'Settings', icon: Cog, permission: 'super_admin', group: 'System', component: lazy(() => import('./insights/pages/SettingsPage')) },
  { id: 'audit', path: 'audit', label: 'Audit Logs', icon: ScrollText, permission: 'super_admin', group: 'System', component: lazy(() => import('./insights/pages/AuditPage')) },
];
