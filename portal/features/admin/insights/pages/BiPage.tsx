import { BadgeCheck, Briefcase, CalendarCheck, Inbox, Users } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { StatCard } from '@/components/ui/StatCard';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatInr, formatMonth, formatNumber, toNumber } from '@/lib/format';
import { useBi } from '../api';
import { asArray, biHasData, formatPct, ratioPct } from '../logic';
import { NoAccess, QBlock, RangeBar, Section, SeriesChart, SERIES_STYLE, useRangeState } from '../parts';
import type { BiOverview, BiService } from '../types';
import { useAdminAccess } from '../../AdminContext';

export default function BiPage() {
  const { can } = useAdminAccess();
  const range = useRangeState(90);
  const allowed = can('analytics') && can('reports');
  const q = useBi(range.bounds, allowed);

  if (!allowed) {
    return (
      <>
        <PageHeader title="Business intelligence" />
        <NoAccess title="Business intelligence needs two modules">This view combines website data and finance, so it requires both the Website analytics and Reports modules. Ask a super admin to grant the missing one.</NoAccess>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Business intelligence" eyebrow="Insights"
        description="How website interest turns into leads, clients and revenue. All figures are counted by the database for the chosen period; ratios are shown only where there is something to divide by." />
      <RangeBar state={range} showCompare={false} />
      {range.error && <p role="alert" className="mb-4 text-sm font-medium text-danger-700">{range.error}</p>}
      {!range.bounds ? (
        <Card><EmptyState title="Choose a valid period" description={range.error ?? 'Pick a start and end date.'} /></Card>
      ) : (
        <QBlock query={q} label="business intelligence" rows={4} isEmpty={(d) => !biHasData(d)}
          empty={<Card><EmptyState title="Nothing recorded in this period" description="There are no website views, leads, applications, follow-ups or commission entries for these dates, so there is nothing to analyse. Try a longer period." /></Card>}>
          {(d) => <BiBody d={d} />}
        </QBlock>
      )}
    </>
  );
}

function BiBody({ d }: { d: BiOverview }) {
  const f = d.funnel; const r = d.recruitment; const fu = d.followup_effectiveness;
  const services = asArray<BiService>(d.services);
  const trend = asArray<BiOverview['revenue_trend'][number]>(d.revenue_trend).map((m) => ({
    label: formatMonth(m.month), eligible: toNumber(m.eligible), company_share: toNumber(m.company_share), partner_share: toNumber(m.partner_share),
  }));

  const cols: Column<BiService>[] = [
    { key: 'n', header: 'Service', primary: true, cell: (s) => <span className="font-medium">{s.name}</span>, sortValue: (s) => s.name },
    { key: 'w', header: 'Website views', align: 'right', cell: (s) => formatNumber(s.website_views), sortValue: (s) => toNumber(s.website_views) },
    { key: 'l', header: 'Leads', align: 'right', cell: (s) => formatNumber(s.leads), sortValue: (s) => toNumber(s.leads) },
    { key: 'o', header: 'Onboarded', align: 'right', cell: (s) => formatNumber(s.onboarded), sortValue: (s) => toNumber(s.onboarded) },
    { key: 'c', header: 'Lead to onboarded', align: 'right', hideOnMobile: true, cell: (s) => formatPct(ratioPct(toNumber(s.onboarded), toNumber(s.leads))), sortValue: (s) => ratioPct(toNumber(s.onboarded), toNumber(s.leads)) },
    { key: 'e', header: 'Eligible revenue', align: 'right', cell: (s) => <span className="tabular whitespace-nowrap">{formatInr(s.eligible_revenue, { fractionDigits: 2 })}</span>, sortValue: (s) => toNumber(s.eligible_revenue) },
  ];

  return (
    <div className="space-y-4">
      <section aria-label="Website enquiries">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Website enquiries" value={formatNumber(f.website_enquiries)} icon={<Inbox className="h-4 w-4" />} hint="Received in this period" />
          <StatCard label="Converted to leads" value={formatNumber(f.enquiries_converted)} icon={<BadgeCheck className="h-4 w-4" />} hint={f.website_enquiries > 0 ? `${formatPct(ratioPct(toNumber(f.enquiries_converted), toNumber(f.website_enquiries)))} of enquiries` : 'No enquiries to compare'} />
          <StatCard label="Waiting for action" value={formatNumber(f.unconverted_enquiries)} tone={toNumber(f.unconverted_enquiries) > 0 ? 'gold' : 'default'} hint="All new enquiries to date, not limited to this period" />
          <StatCard label="Partner applications" value={formatNumber(r.applications)} icon={<Users className="h-4 w-4" />} hint={`${formatNumber(r.approved)} approved, ${formatNumber(r.rejected)} rejected${toNumber(r.applications) - toNumber(r.approved) - toNumber(r.rejected) > 0 ? `, ${formatNumber(toNumber(r.applications) - toNumber(r.approved) - toNumber(r.rejected))} pending` : ''}`} />
        </div>
      </section>

      <Section title="Service performance" description="Website views, leads created, leads onboarded and eligible revenue in the period, per service.">
        <DataTable label="Service performance" columns={cols} rows={services} rowKey={(s) => s.name} initialSort={{ key: 'e', dir: 'desc' }} emptyTitle="No services" emptyDescription="No services exist yet." />
      </Section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Follow-up effectiveness" description="Follow-ups that were due in this period.">
          <dl className="grid grid-cols-3 gap-3 text-center">
            <div><dt className="text-xs uppercase text-ink-muted">Completed</dt><dd className="tabular font-serif text-2xl font-semibold">{formatNumber(fu.completed)}</dd></div>
            <div><dt className="text-xs uppercase text-ink-muted">On time</dt><dd className="tabular font-serif text-2xl font-semibold">{formatNumber(fu.completed_on_time)}</dd><dd className="text-xs text-ink-muted">{formatPct(ratioPct(toNumber(fu.completed_on_time), toNumber(fu.completed)))} of completed</dd></div>
            <div><dt className="text-xs uppercase text-ink-muted">Positive outcome</dt><dd className="tabular font-serif text-2xl font-semibold">{formatNumber(fu.positive_outcomes)}</dd><dd className="text-xs text-ink-muted">{formatPct(ratioPct(toNumber(fu.positive_outcomes), toNumber(fu.completed)))} of completed</dd></div>
          </dl>
          <p className="mt-3 flex items-start gap-2 text-xs text-ink-muted"><CalendarCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />On time means completed within 2 hours of the due time. Positive outcomes are interested, confirmed or pricing discussion.</p>
        </Section>
        <Section title="Recruitment" description="Partner applications created in this period.">
          <dl className="grid grid-cols-3 gap-3 text-center">
            <div><dt className="text-xs uppercase text-ink-muted">Applications</dt><dd className="tabular font-serif text-2xl font-semibold">{formatNumber(r.applications)}</dd></div>
            <div><dt className="text-xs uppercase text-ink-muted">Approved</dt><dd className="tabular font-serif text-2xl font-semibold">{formatNumber(r.approved)}</dd><dd className="text-xs text-ink-muted">{formatPct(ratioPct(toNumber(r.approved), toNumber(r.applications)))}</dd></div>
            <div><dt className="text-xs uppercase text-ink-muted">Rejected</dt><dd className="tabular font-serif text-2xl font-semibold">{formatNumber(r.rejected)}</dd><dd className="text-xs text-ink-muted">{formatPct(ratioPct(toNumber(r.rejected), toNumber(r.applications)))}</dd></div>
          </dl>
          <p className="mt-3 flex items-start gap-2 text-xs text-ink-muted"><Briefcase className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Applications still pending review are not counted as approved or rejected.</p>
        </Section>
      </div>

      <SeriesChart title="Revenue by month" description="Eligible revenue and how it was shared, from commission entries (reversals included)."
        data={trend} emptyText="No commission entries in this period"
        series={[{ key: 'eligible', label: 'Eligible revenue', ...SERIES_STYLE[0]! }, { key: 'company_share', label: 'Company share', ...SERIES_STYLE[1]! }, { key: 'partner_share', label: 'Partner share', ...SERIES_STYLE[2]! }]}
        formatValue={(n) => formatInr(n, { compact: true })}
        note="Months with no commission entries are not drawn, and only months inside the chosen period appear." />
    </div>
  );
}
