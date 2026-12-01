import { Link } from 'react-router-dom';
import { AlertCircle, BadgeCheck, CalendarClock, CircleDollarSign, Clock3, Handshake, Hourglass, IndianRupee, MessageSquareReply, PiggyBank, PlusCircle, Users, Wallet } from 'lucide-react';
import { useMemo } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { Card, CardHeader } from '@/components/ui/Card';
import { ErrorBanner, EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Badge } from '@/components/ui/Badge';
import { ChartCard } from '@/components/charts/ChartCard';
import { buttonLinkClass } from '@/components/ui/buttonLink';
import { TAGLINE } from '@/lib/constants';
import { formatDateTime, formatInr, formatMonth, formatNumber } from '@/lib/format';
import { useDashboard, useFollowUps } from './api';
import { usePartner } from './PartnerContext';
import { useAuth } from '@/auth/context';

export default function DashboardPage() {
  const dash = useDashboard();
  const tasks = useFollowUps();
  const partner = usePartner();
  const { profile } = useAuth();
  const d = dash.data;
  const loading = dash.isPending;
  const money = (v: number | undefined) => (v === undefined ? '' : formatInr(v));

  const upcoming = useMemo(() => (tasks.data ?? []).filter((t) => t.status === 'pending').slice(0, 6), [tasks.data]);
  const isNew = !!d && d.total_clients_engaged === 0;
  const now = Date.now();

  return (
    <>
      <PageHeader eyebrow={`Partner ${partner.partner_code}`} title="Welcome to Shree Digitax Partner Network" description={<>{profile?.full_name ? <span className="font-semibold text-ink">Hello, {profile.full_name}. </span> : null}{TAGLINE}</>}
        actions={<Link to="/partner/clients?new=1" className={buttonLinkClass('gold')}><PlusCircle className="h-4 w-4" aria-hidden /> Add a lead</Link>} />

      {dash.isError && <div className="mb-6"><ErrorBanner error={dash.error} onRetry={() => void dash.refetch()} /></div>}

      {isNew && (
        <Card className="mb-6 border-gold-300 bg-gold-50">
          <EmptyState icon={<Handshake className="h-6 w-6" aria-hidden />} title="Your network starts here" description="You have no clients yet. Add your first lead and Shree Digitax will help you take it forward. Earnings appear here once a client is onboarded and pays."
            action={<Link to="/partner/clients?new=1" className={buttonLinkClass('primary')}>Add your first lead</Link>} />
        </Card>
      )}

      <section aria-labelledby="h-pipe" className="mb-8">
        <h2 id="h-pipe" className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Client pipeline</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Clients engaged" loading={loading} value={formatNumber(d?.total_clients_engaged)} icon={<Users className="h-4 w-4" />} />
          <StatCard label="In negotiation" loading={loading} value={formatNumber(d?.clients_in_negotiation)} icon={<Handshake className="h-4 w-4" />} />
          <StatCard label="Onboarded" loading={loading} value={formatNumber(d?.clients_onboarded)} icon={<BadgeCheck className="h-4 w-4" />} />
          <StatCard label="Follow-ups due today" loading={loading} value={formatNumber(d?.followups_due_today)} icon={<CalendarClock className="h-4 w-4" />} />
          <StatCard label="Overdue follow-ups" loading={loading} value={formatNumber(d?.followups_overdue)} icon={<AlertCircle className="h-4 w-4" />} tone={d && d.followups_overdue > 0 ? 'danger' : 'default'} />
          <StatCard label="Pending client responses" loading={loading} value={formatNumber(d?.pending_client_responses)} icon={<MessageSquareReply className="h-4 w-4" />} />
        </div>
      </section>

      <section aria-labelledby="h-earn" className="mb-8">
        <h2 id="h-earn" className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Revenue and commission</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Eligible revenue" loading={loading} value={money(d?.eligible_revenue)} icon={<IndianRupee className="h-4 w-4" />} />
          <StatCard label="Commission earnings" loading={loading} value={money(d?.commission_earned)} icon={<Wallet className="h-4 w-4" />} tone="navy" />
          <StatCard label="Pending approval" loading={loading} value={money(d?.commission_pending_approval)} icon={<Hourglass className="h-4 w-4" />} />
          <StatCard label="Approved" loading={loading} value={money(d?.commission_approved)} icon={<BadgeCheck className="h-4 w-4" />} />
          <StatCard label="Paid" loading={loading} value={money(d?.commission_paid)} icon={<CircleDollarSign className="h-4 w-4" />} />
          <StatCard label="Outstanding" loading={loading} value={money(d?.outstanding_amount)} icon={<PiggyBank className="h-4 w-4" />} tone="gold" hint="Not yet paid to you" />
        </div>
      </section>

      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        <ChartCard title="Monthly earnings" description="Your commission share by month (last 12 months)" loading={loading} valueLabel="Commission" formatValue={(n) => formatInr(n, { compact: true })}
          data={d?.monthly_earnings.map((m) => ({ label: formatMonth(m.month), value: Number(m.amount) }))} emptyText="No earnings yet" />
        <ChartCard title="Service-wise earnings" description="Where your commission comes from" loading={loading} valueLabel="Commission" formatValue={(n) => formatInr(n, { compact: true })}
          data={d?.service_earnings.map((s) => ({ label: s.service, value: Number(s.amount) }))} emptyText="No earnings yet" />
      </div>

      <Card>
        <CardHeader title="Upcoming follow-ups" description="Your next scheduled calls and meetings" action={<Link to="/partner/followups" className={buttonLinkClass('secondary', 'sm')}>Open Follow-up Centre</Link>} />
        <div className="p-5 pt-3">
          {tasks.isPending ? (
            <div aria-busy="true" className="space-y-2"><Skeleton className="h-12" /><Skeleton className="h-12" /><span role="status" className="sr-only">Loading follow-ups</span></div>
          ) : tasks.isError ? (
            <ErrorBanner error={tasks.error} onRetry={() => void tasks.refetch()} />
          ) : upcoming.length === 0 ? (
            <EmptyState icon={<Clock3 className="h-6 w-6" aria-hidden />} title="No follow-ups scheduled" description="Schedule a call or meeting from the Follow-up Centre to stay on top of your clients." className="py-6" />
          ) : (
            <ul className="divide-y divide-line/70">
              {upcoming.map((t) => {
                const overdue = new Date(t.due_at).getTime() < now;
                return (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{t.client?.contact_person ?? 'Client'}{t.client?.business_name ? <span className="font-normal text-ink-muted"> · {t.client.business_name}</span> : null}</p>
                      <p className="text-sm text-ink-muted">{t.title || (t.kind === 'meeting' ? 'Meeting' : 'Call')}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {overdue && <Badge tone="danger">Overdue</Badge>}
                      <span className="tabular text-sm text-ink-soft">{formatDateTime(t.due_at)}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Card>
    </>
  );
}
