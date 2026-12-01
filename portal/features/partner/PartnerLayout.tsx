import { useQuery } from '@tanstack/react-query';
import { Bell, Briefcase, CalendarClock, FileSignature, HelpCircle, KanbanSquare, LayoutDashboard, MessageCircleMore, ReceiptText, Star, UserRound, Users, Wallet } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import type { NavGroup } from '@/components/layout/nav';
import { useAuth } from '@/auth/context';
import { select, supabase } from '@/lib/api';
import type { Partner } from '@/lib/types';
import { FullPageSpinner, StatusScreen } from '@/auth/screens';
import { ErrorState } from '@/components/ui/EmptyState';
import { useRealtimeInvalidate } from '@/hooks/useRealtime';
import { PartnerContext } from './PartnerContext';
import { pk } from './api';
import { COMPANY } from '@/lib/constants';

export const PARTNER_NAV: NavGroup[] = [
  { items: [{ to: '/partner', label: 'Dashboard', icon: LayoutDashboard, end: true }] },
  { label: 'Clients', items: [
    { to: '/partner/clients', label: 'My Clients', icon: Users },
    { to: '/partner/leads', label: 'Lead Management', icon: KanbanSquare },
    { to: '/partner/followups', label: 'Follow-up Centre', icon: CalendarClock },
    { to: '/partner/whatsapp', label: 'WhatsApp Reminders', icon: MessageCircleMore },
    { to: '/partner/feedback', label: 'Client Feedback', icon: Star },
  ] },
  { label: 'Earnings', items: [
    { to: '/partner/revenue', label: 'My Revenue', icon: Wallet },
    { to: '/partner/statements', label: 'Commission Statements', icon: ReceiptText },
  ] },
  { label: 'Account', items: [
    { to: '/partner/notifications', label: 'Notifications', icon: Bell },
    { to: '/partner/agreement', label: 'My Agreement', icon: FileSignature },
    { to: '/partner/profile', label: 'My Profile', icon: UserRound },
    { to: '/partner/help', label: 'Help & Support', icon: HelpCircle },
  ] },
];

/** Partner portal frame: loads the partner's own `partners` row and refreshes data live when their rows change. */
export function PartnerLayout() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ['p', 'self', user?.id], enabled: !!user, staleTime: 5 * 60_000,
    queryFn: () => select<Partner | null>(supabase.from('partners').select('*').eq('profile_id', user!.id).maybeSingle()),
  });
  const pid = q.data?.id;
  const f = `partner_id=eq.${pid}`;
  useRealtimeInvalidate(`partner-${pid}`, [
    { table: 'clients', filter: f, keys: [pk.clients, pk.dashboard, pk.consent] },
    { table: 'follow_up_tasks', filter: f, keys: [pk.followups, pk.dashboard] },
    { table: 'commission_entries', filter: f, keys: [pk.commissions, pk.dashboard] },
    { table: 'whatsapp_reminders', filter: f, keys: [pk.wa] },
  ], !!pid);

  if (q.isPending) return <FullPageSpinner label="Loading your partner workspace" />;
  if (q.isError) return <div className="grid min-h-screen place-items-center bg-canvas"><ErrorState error={q.error} onRetry={() => void q.refetch()} title="We could not load your workspace" /></div>;
  if (!q.data) {
    return (
      <StatusScreen icon={<Briefcase className="h-7 w-7" aria-hidden />} title="Your partner record is not ready">
        <p>Your login is active but no partner record is linked to it yet. Please contact <a className="font-semibold underline" href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.</p>
      </StatusScreen>
    );
  }
  return (
    <PartnerContext.Provider value={q.data}>
      <AppShell nav={PARTNER_NAV} portalLabel="Partner Portal" notificationsPath="/partner/notifications" profilePath="/partner/profile" />
    </PartnerContext.Provider>
  );
}
