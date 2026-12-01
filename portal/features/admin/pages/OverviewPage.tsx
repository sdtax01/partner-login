import { Link } from 'react-router-dom';
import { AlertTriangle, BadgeCheck, CalendarClock, CircleDollarSign, Copy, Globe, Handshake, Hourglass, IndianRupee, UserCheck, UserPlus, Users, UserX, Zap } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { Card, CardHeader } from '@/components/ui/Card';
import { ErrorBanner } from '@/components/ui/EmptyState';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { formatInr, formatNumber } from '@/lib/format';
import { useAuth } from '@/auth/context';
import { useAdminAccess } from '../AdminContext';
import { useAdminDashboard } from '../api';
import type { AdminDashboard } from '../types';

type Top = AdminDashboard['top_partners'][number];
const topCols: Column<Top>[] = [
  { key: 'name', header: 'Partner', primary: true, cell: (r) => <><span className="font-medium">{r.full_name}</span> <span className="text-ink-muted">({r.partner_code})</span></>, sortValue: (r) => r.full_name },
  { key: 'clients', header: 'Clients', align: 'right', cell: (r) => formatNumber(r.clients), sortValue: (r) => r.clients },
  { key: 'rev', header: 'Eligible revenue', align: 'right', cell: (r) => formatInr(r.eligible_revenue), sortValue: (r) => r.eligible_revenue },
];

export default function OverviewPage() {
  const q = useAdminDashboard();
  const { profile } = useAuth();
  const { can } = useAdminAccess();
  const d = q.data;
  const loading = q.isPending;
  const n = (v: number | undefined) => (v === undefined ? '' : formatNumber(v));
  const money = (v: number | undefined) => (v === undefined ? '' : formatInr(v));

  return (
    <>
      <PageHeader eyebrow="Admin portal" title="Overview" description={profile?.full_name ? `Signed in as ${profile.full_name}. Figures update live from the database.` : 'Figures update live from the database.'} />
      {q.isError && <div className="mb-6"><ErrorBanner error={q.error} onRetry={() => void q.refetch()} /></div>}

      <section aria-labelledby="o-partners" className="mb-8">
        <h2 id="o-partners" className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Partner network</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Partners" loading={loading} value={n(d?.partners.total)} icon={<Users className="h-4 w-4" />} />
          <StatCard label="Active" loading={loading} value={n(d?.partners.active)} icon={<UserCheck className="h-4 w-4" />} />
          <StatCard label="Suspended" loading={loading} value={n(d?.partners.suspended)} icon={<UserX className="h-4 w-4" />} />
          <StatCard label="Applications pending" loading={loading} value={n(d?.partners.pending_registrations)} icon={<UserPlus className="h-4 w-4" />}
            tone={d && d.partners.pending_registrations > 0 ? 'gold' : 'default'} hint={can('applications') ? <Link className="font-semibold underline" to="/admin/applications">Review applications</Link> : undefined} />
        </div>
      </section>

      <section aria-labelledby="o-crm" className="mb-8">
        <h2 id="o-crm" className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Clients and follow-ups</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-6">
          <StatCard label="Clients engaged" loading={loading} value={n(d?.crm.total_clients_engaged)} icon={<Users className="h-4 w-4" />} />
          <StatCard label="In negotiation" loading={loading} value={n(d?.crm.negotiation)} icon={<Handshake className="h-4 w-4" />} />
          <StatCard label="Onboarded" loading={loading} value={n(d?.crm.onboarded)} icon={<BadgeCheck className="h-4 w-4" />} />
          <StatCard label="Lost" loading={loading} value={n(d?.crm.lost)} />
          <StatCard label="Conversion" loading={loading} value={d ? `${d.crm.conversion_ratio_pct}%` : ''} hint="Onboarded of engaged" />
          <StatCard label="Inactive leads" loading={loading} value={n(d?.crm.inactive_leads)} icon={<Hourglass className="h-4 w-4" />} />
          <StatCard label="Open duplicates" loading={loading} value={n(d?.crm.open_duplicates)} icon={<Copy className="h-4 w-4" />} tone={d && d.crm.open_duplicates > 0 ? 'gold' : 'default'}
            hint={can('crm') ? <Link className="font-semibold underline" to="/admin/crm">Resolve</Link> : undefined} />
          <StatCard label="Follow-ups due today" loading={loading} value={n(d?.followups.due_today)} icon={<CalendarClock className="h-4 w-4" />} />
          <StatCard label="Overdue follow-ups" loading={loading} value={n(d?.followups.overdue)} icon={<AlertTriangle className="h-4 w-4" />} tone={d && d.followups.overdue > 0 ? 'danger' : 'default'}
            hint={can('followups') ? <Link className="font-semibold underline" to="/admin/followups">Open follow-ups</Link> : undefined} />
        </div>
      </section>

      {d?.financial && (
        <section aria-labelledby="o-fin" className="mb-8">
          <h2 id="o-fin" className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Revenue and commission</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Eligible revenue" value={money(d.financial.eligible_revenue)} icon={<IndianRupee className="h-4 w-4" />} />
            <StatCard label="Company share" value={money(d.financial.company_share)} tone="navy" />
            <StatCard label="Partner commission" value={money(d.financial.partner_commission)} />
            <StatCard label="Pending commission" value={money(d.financial.pending_commission)} icon={<Hourglass className="h-4 w-4" />} />
            <StatCard label="Approved commission" value={money(d.financial.approved_commission)} />
            <StatCard label="Outstanding payouts" value={money(d.financial.outstanding_payouts)} tone="gold" />
            <StatCard label="Commission paid" value={money(d.financial.commission_paid)} icon={<CircleDollarSign className="h-4 w-4" />} />
            <StatCard label="Payments to verify" value={n(d.financial.payments_awaiting_verification)} />
          </div>
        </section>
      )}

      {d?.website && (
        <section aria-labelledby="o-web" className="mb-8">
          <h2 id="o-web" className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Website</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Live visitors" value={n(d.website.live_visitors)} icon={<Globe className="h-4 w-4" />} />
            <StatCard label="Visitors today" value={n(d.website.visitors_today)} />
            <StatCard label="Enquiries (30 days)" value={n(d.website.enquiries_30d)} />
            <StatCard label="New website enquiries" value={n(d.website.new_website_enquiries)} />
          </div>
        </section>
      )}

      {d && (d.automation.failed_executions > 0 || d.automation.outbox_dead > 0) && (
        <Card className="mb-8 border-warning-600/30 bg-warning-50">
          <div className="flex items-start gap-3 p-4 text-sm text-warning-700" role="status">
            <Zap className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>Automation needs attention: {formatNumber(d.automation.failed_executions)} failed run(s) and {formatNumber(d.automation.outbox_dead)} undeliverable message(s). {formatNumber(d.automation.outbox_pending)} message(s) are queued.</p>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title="Top partners" description="Ranked by eligible revenue" />
        <div className="p-2 sm:p-4">
          <DataTable label="Top partners" columns={topCols} rows={d?.top_partners} rowKey={(r) => r.partner_id} loading={loading} error={q.error} onRetry={() => void q.refetch()}
            emptyTitle="No partner activity yet" emptyDescription="Partners appear here once they have clients and revenue." pageSize={10} />
        </div>
      </Card>
    </>
  );
}
