import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Eye, Globe2, Info, MessageCircle, MousePointerClick, RefreshCw, Smartphone, Timer, UserPlus, Users } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatCard } from '@/components/ui/StatCard';
import { Tabs, TabPanel } from '@/components/ui/Tabs';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/EmptyState';
import { SelectField } from '@/components/ui/FormField';
import { Badge } from '@/components/ui/Badge';
import { formatNumber, formatRelative, formatTime, toNumber } from '@/lib/format';
import { useAnalytics, useAnalyticsLive } from '../api';
import {
  asArray, describeChange, describeComparison, formatDuration, formatPct, funnelHasData, funnelRows, hasNoTraffic, readInsights, type FunnelRow,
} from '../logic';
import { alignTrend, eventLabel, humanize, type TrendMetric } from '../logic2';
import { NoAccess, QBlock, RangeBar, Section, SeriesChart, SERIES_STYLE, ShareBars, useRangeState } from '../parts';
import type {
  AnalyticsFunnel, AnalyticsInsights, AnalyticsOverview, DeviceStat, JourneyStat, LandingStat, ServiceStat, SourceStat, TrendPoint,
} from '../types';
import { useAdminAccess } from '../../AdminContext';

type TabId = 'overview' | 'services' | 'audience' | 'funnels' | 'insights';
const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'overview', label: 'Overview' }, { id: 'services', label: 'Services' }, { id: 'audience', label: 'Sources and devices' },
  { id: 'funnels', label: 'Funnels and journeys' }, { id: 'insights', label: 'Insights' },
];
const METRIC_LABEL: Record<TrendMetric, string> = { visitors: 'Visitors', sessions: 'Sessions', page_views: 'Page views' };

export default function AnalyticsPage() {
  const { can } = useAdminAccess();
  const range = useRangeState(30);
  const [tab, setTab] = useState<TabId>('overview');

  if (!can('analytics')) return <><PageHeader title="Website analytics" /><NoAccess /></>;

  return (
    <>
      <PageHeader title="Live website analytics" eyebrow="Insights"
        description="Visits recorded by the website tracker. Figures are counts from the database; nothing is estimated or filled in." />
      <LivePanel />
      <RangeBar state={range} />
      {range.error && <p role="alert" className="mb-4 text-sm font-medium text-danger-700">{range.error}</p>}
      <Tabs label="Analytics sections" value={tab} onChange={(v) => setTab(v as TabId)} tabs={TABS} />
      <TabPanel label={TABS.find((t) => t.id === tab)!.label}>
        {!range.bounds ? (
          <Card><EmptyState title="Choose a valid period" description={range.error ?? 'Pick a start and end date to load analytics.'} /></Card>
        ) : tab === 'overview' ? <OverviewTab range={range} />
          : tab === 'services' ? <ServicesTab range={range} />
            : tab === 'audience' ? <AudienceTab range={range} />
              : tab === 'funnels' ? <FunnelsTab range={range} />
                : <InsightsTab range={range} />}
      </TabPanel>
    </>
  );
}

type RangeState = ReturnType<typeof useRangeState>;

/* ------------------------------------------------------------------ live */
function LivePanel() {
  const q = useAnalyticsLive();
  const d = q.data;
  return (
    <section aria-labelledby="live-h" className="card mb-4">
      <CardHeader as="h2" title={<span id="live-h">Right now</span>}
        description={d ? `Visitors seen in the last ${d.timeout_minutes} minutes. Refreshes every 15 seconds while this tab is open.` : 'Refreshes every 15 seconds while this tab is open.'}
        action={<Button size="sm" variant="secondary" onClick={() => void q.refetch()} loading={q.isFetching && !q.isPending} icon={<RefreshCw className="h-4 w-4" aria-hidden />}>Refresh</Button>} />
      <div className="p-5 pt-3">
        {q.error && d && <div className="mb-3"><ErrorBanner error={q.error} onRetry={() => void q.refetch()} /></div>}
        <QBlock query={q} label="live visitors" rows={2}>
          {(live) => (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,16rem)_1fr]">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
                <StatCard label="Active visitors" value={formatNumber(live.active_visitors)} icon={<Users className="h-4 w-4" />} />
                <StatCard label="Active sessions" value={formatNumber(live.active_sessions)} icon={<Activity className="h-4 w-4" />} />
                <p className="col-span-2 text-xs text-ink-muted lg:col-span-1">Updated {formatTime(live.as_of)} IST</p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">Pages being viewed</h3>
                  {asArray<{ path: string | null; sessions: number }>(live.active_pages).length === 0
                    ? <p className="text-sm text-ink-muted">No one is on the website right now.</p>
                    : <ul className="space-y-1.5 text-sm">{asArray<{ path: string | null; sessions: number }>(live.active_pages).map((p) => (
                      <li key={p.path ?? 'unknown'} className="flex justify-between gap-3"><span className="min-w-0 break-all font-medium">{p.path ?? 'Unknown page'}</span><span className="tabular shrink-0 text-ink-soft">{formatNumber(p.sessions)} {toNumber(p.sessions) === 1 ? 'session' : 'sessions'}</span></li>))}</ul>}
                </div>
                <div>
                  <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">Latest activity</h3>
                  {asArray<AnalyticsLiveItem>(live.feed).length === 0
                    ? <p className="text-sm text-ink-muted">No recent activity in this window.</p>
                    : <ul aria-label="Latest visitor activity" className="max-h-60 space-y-2 overflow-auto pr-1 text-sm">{asArray<AnalyticsLiveItem>(live.feed).map((f) => (
                      <li key={f.id} className="border-b border-line/60 pb-1.5">
                        <p className="font-medium">{eventLabel(f.event_type)}{f.path ? <span className="font-normal text-ink-soft"> · {f.path}</span> : null}</p>
                        <p className="text-xs text-ink-muted">{formatRelative(f.occurred_at)} · {humanize(f.source_category)} · {humanize(f.device_category)}</p>
                      </li>))}</ul>}
                </div>
              </div>
            </div>
          )}
        </QBlock>
      </div>
    </section>
  );
}
type AnalyticsLiveItem = { id: number; event_type: string; path: string | null; occurred_at: string; source_category: string; device_category: string };

/* ------------------------------------------------------------------ overview */
function NoTraffic({ hint }: { hint?: string }) {
  return (
    <Card><EmptyState icon={<Eye className="h-6 w-6" aria-hidden />} title="No visits recorded in this period"
      description={hint ?? 'Nothing has been tracked for these dates, so there are no figures to show. Try a longer period, and check that website analytics collection is switched on in Settings.'} /></Card>
  );
}

function OverviewTab({ range }: { range: RangeState }) {
  const cur = useAnalytics<AnalyticsOverview>('overview', range.bounds);
  const prev = useAnalytics<AnalyticsOverview>('overview', range.prev, { enabled: range.compare });
  const trend = useAnalytics<TrendPoint[]>('trend', range.bounds);
  const prevTrend = useAnalytics<TrendPoint[]>('trend', range.prev, { enabled: range.compare });
  const [metric, setMetric] = useState<TrendMetric>('visitors');

  const o = cur.data;
  const p = range.compare ? prev.data : undefined;
  const prevHasTraffic = !!p && !hasNoTraffic(p);
  const cmp = (key: keyof AnalyticsOverview, unit = ''): string | undefined => {
    if (!range.compare || !o) return undefined;
    if (prev.isPending) return 'Loading previous period…';
    if (prev.error || !p) return 'Previous period unavailable';
    if (!prevHasTraffic) return 'No visits in previous period';
    return describeChange(toNumber(o[key]), toNumber(p[key]), unit);
  };

  const rows = useMemo(() => alignTrend(trend.data, range.compare ? (prevTrend.data ?? null) : null, metric), [trend.data, prevTrend.data, range.compare, metric]);
  const showPrev = range.compare && !!prevTrend.data && prevHasTraffic;

  return (
    <div className="space-y-4">
      <QBlock query={cur} label="the overview" rows={2} isEmpty={hasNoTraffic} empty={<NoTraffic />}>
        {(ov) => (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard label="Unique visitors" value={formatNumber(ov.unique_visitors)} hint={cmp('unique_visitors')} icon={<Users className="h-4 w-4" />} />
              <StatCard label="Sessions" value={formatNumber(ov.sessions)} hint={cmp('sessions')} icon={<Activity className="h-4 w-4" />} />
              <StatCard label="Page views" value={formatNumber(ov.page_views)} hint={cmp('page_views')} icon={<Eye className="h-4 w-4" />} />
              <StatCard label="Pages per session" value={String(toNumber(ov.pages_per_session))} hint={cmp('pages_per_session')} icon={<MousePointerClick className="h-4 w-4" />} />
              <StatCard label="New visitors" value={formatNumber(ov.new_visitors)} hint={cmp('new_visitors')} icon={<UserPlus className="h-4 w-4" />} />
              <StatCard label="Returning visitors" value={formatNumber(ov.returning_visitors)} hint={cmp('returning_visitors')} icon={<Users className="h-4 w-4" />} />
              <StatCard label="Average visit length" value={formatDuration(ov.avg_session_seconds)} hint={cmp('avg_session_seconds', 's')} icon={<Timer className="h-4 w-4" />} />
              <StatCard label="Bounce rate" value={formatPct(ov.bounce_rate_pct)} hint={cmp('bounce_rate_pct', '%')} icon={<Globe2 className="h-4 w-4" />} />
              <StatCard label="WhatsApp clicks" value={formatNumber(ov.whatsapp_clicks)} hint={cmp('whatsapp_clicks')} icon={<MessageCircle className="h-4 w-4" />} />
              <StatCard label="Enquiries" value={formatNumber(ov.enquiries)} hint={cmp('enquiries')} icon={<MessageCircle className="h-4 w-4" />} />
            </div>
            <p className="text-xs text-ink-muted">
              Unique visitors today {formatNumber(ov.visitors_today)}, last 7 days {formatNumber(ov.visitors_7d)}, last 30 days {formatNumber(ov.visitors_30d)} (fixed windows, independent of the period above).
              Visitors are counted from anonymous identifiers; one person on two devices counts twice.
            </p>
            <SeriesChart title="Traffic over time" description="Per IST calendar day"
              data={rows} loading={trend.isPending} emptyText="No daily data for this period"
              series={[{ key: 'current', label: `${METRIC_LABEL[metric]} (this period)`, ...SERIES_STYLE[0]! }, ...(showPrev ? [{ key: 'previous', label: `${METRIC_LABEL[metric]} (previous period)`, ...SERIES_STYLE[1]! }] : [])]}
              formatValue={(n) => formatNumber(n)}
              note={<>{trend.error && <span role="alert" className="mr-2 font-medium text-danger-700">Daily trend could not be refreshed.</span>}
                {showPrev ? 'The previous period is lined up by day number; days with no previous-period row are left as gaps.' : range.compare && !prevHasTraffic && !prev.isPending ? 'The previous period has no recorded visits, so no comparison line is drawn.' : null}</>} />
            <div className="max-w-xs">
              <SelectField label="Chart metric" value={metric} onChange={(e) => setMetric(e.target.value as TrendMetric)}>
                {(Object.keys(METRIC_LABEL) as TrendMetric[]).map((m) => <option key={m} value={m}>{METRIC_LABEL[m]}</option>)}
              </SelectField>
            </div>
          </>
        )}
      </QBlock>
    </div>
  );
}

/* ------------------------------------------------------------------ services */
function ServicesTab({ range }: { range: RangeState }) {
  const q = useAnalytics<ServiceStat[]>('services', range.bounds);
  const cols: Column<ServiceStat>[] = [
    { key: 'r', header: 'Rank', hideOnMobile: true, cell: (r) => toNumber(r.rank), sortValue: (r) => toNumber(r.rank) },
    { key: 'n', header: 'Service', primary: true, cell: (r) => <span className="font-medium">{r.label}</span>, sortValue: (r) => r.label },
    { key: 'v', header: 'Views', align: 'right', cell: (r) => formatNumber(r.views), sortValue: (r) => toNumber(r.views) },
    { key: 'pv', header: 'Previous period views', align: 'right', hideOnMobile: true, cell: (r) => formatNumber(r.prev_views), sortValue: (r) => toNumber(r.prev_views) },
    { key: 'u', header: 'Unique visitors', align: 'right', hideOnMobile: true, cell: (r) => formatNumber(r.unique_visitors), sortValue: (r) => toNumber(r.unique_visitors) },
    { key: 'e', header: 'Time on service', align: 'right', hideOnMobile: true, cell: (r) => formatDuration(r.engaged_seconds), sortValue: (r) => toNumber(r.engaged_seconds) },
    { key: 'c', header: 'Contact clicks', align: 'right', cell: (r) => formatNumber(r.cta_clicks), sortValue: (r) => toNumber(r.cta_clicks) },
    { key: 'q', header: 'Enquiries', align: 'right', cell: (r) => formatNumber(r.enquiries), sortValue: (r) => toNumber(r.enquiries) },
    { key: 'cv', header: 'Conversion', align: 'right', cell: (r) => formatPct(r.conversion_pct), sortValue: (r) => r.conversion_pct },
  ];
  return (
    <Section title="Service interest" description="Views, contact clicks and enquiries per service. Conversion shows a dash where the service has no views to divide by.">
      <DataTable label="Service interest" columns={cols} rows={q.data ? asArray<ServiceStat>(q.data) : undefined} rowKey={(r) => r.slug} loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}
        initialSort={{ key: 'v', dir: 'desc' }} emptyTitle="No service views recorded" emptyDescription="Service pages have not been viewed in this period." />
    </Section>
  );
}

/* ------------------------------------------------------------------ sources + devices */
function AudienceTab({ range }: { range: RangeState }) {
  const sources = useAnalytics<SourceStat[]>('sources', range.bounds);
  const devices = useAnalytics<DeviceStat[]>('devices', range.bounds);
  const landing = useAnalytics<LandingStat[]>('landing_pages', range.bounds);

  const srcCols: Column<SourceStat>[] = [
    { key: 's', header: 'Source', primary: true, cell: (r) => <span className="font-medium">{humanize(r.source)}</span>, sortValue: (r) => r.source },
    { key: 'v', header: 'Visitors', align: 'right', cell: (r) => formatNumber(r.visitors), sortValue: (r) => toNumber(r.visitors) },
    { key: 'ss', header: 'Sessions', align: 'right', hideOnMobile: true, cell: (r) => formatNumber(r.sessions), sortValue: (r) => toNumber(r.sessions) },
    { key: 'p', header: 'Page views', align: 'right', hideOnMobile: true, cell: (r) => formatNumber(r.page_views), sortValue: (r) => toNumber(r.page_views) },
    { key: 'e', header: 'Enquiries', align: 'right', cell: (r) => formatNumber(r.enquiries), sortValue: (r) => toNumber(r.enquiries) },
    { key: 'c', header: 'Conversion', align: 'right', cell: (r) => formatPct(r.conversion_pct), sortValue: (r) => r.conversion_pct },
  ];
  const landCols: Column<LandingStat>[] = [
    { key: 'p', header: 'Landing page', primary: true, cell: (r) => <span className="break-all font-medium">{r.path ?? 'Unknown'}</span>, sortValue: (r) => r.path ?? '' },
    { key: 's', header: 'Sessions', align: 'right', cell: (r) => formatNumber(r.sessions), sortValue: (r) => toNumber(r.sessions) },
    { key: 'b', header: 'Bounce', align: 'right', cell: (r) => formatPct(r.bounce_pct), sortValue: (r) => r.bounce_pct },
    { key: 'e', header: 'Enquiries', align: 'right', cell: (r) => formatNumber(r.enquiries), sortValue: (r) => toNumber(r.enquiries) },
  ];
  const deviceItems = asArray<DeviceStat>(devices.data).map((d) => ({ name: humanize(d.device), value: toNumber(d.sessions) }));

  return (
    <div className="space-y-4">
      <Section title="Traffic sources" description="Where visitors came from, as classified by the tracker.">
        <DataTable label="Traffic sources" columns={srcCols} rows={sources.data ? asArray<SourceStat>(sources.data) : undefined} rowKey={(r) => r.source} loading={sources.isPending} error={sources.error} onRetry={() => void sources.refetch()}
          initialSort={{ key: 'v', dir: 'desc' }} emptyTitle="No traffic sources yet" emptyDescription="No visits were recorded in this period." />
      </Section>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Devices" description="Sessions by device type.">
          {devices.isPending ? <p role="status" className="p-3 text-sm text-ink-muted">Loading devices…</p>
            : devices.error && !devices.data ? <ErrorBanner error={devices.error} onRetry={() => void devices.refetch()} />
              : deviceItems.length === 0 ? <EmptyState icon={<Smartphone className="h-6 w-6" aria-hidden />} title="No device data yet" className="py-8" />
                : <ShareBars label="Sessions by device" items={deviceItems} format={(n) => `${formatNumber(n)} sessions`} />}
        </Section>
        <Section title="Top landing pages" description="First page of each session, with its bounce rate.">
          <DataTable label="Landing pages" columns={landCols} rows={landing.data ? asArray<LandingStat>(landing.data) : undefined} rowKey={(r) => r.path ?? 'unknown'} loading={landing.isPending} error={landing.error} onRetry={() => void landing.refetch()}
            pageSize={8} emptyTitle="No landing pages yet" emptyDescription="No sessions were recorded in this period." />
        </Section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ funnels + journeys */
const STEP_LABEL: Record<string, string> = {
  sessions: 'Sessions', service_view: 'Viewed a service', contact_opened: 'Opened contact', enquiry_started: 'Started enquiry', enquiry_submitted: 'Submitted enquiry',
  partner_page_view: 'Viewed partner page', become_partner_click: 'Clicked Become a Partner', registration_submitted: 'Submitted application',
};

function FunnelBlock({ title, steps }: { title: string; steps: FunnelRow[] }) {
  const max = Math.max(1, ...steps.map((s) => s.count));
  return (
    <Section title={title}>
      {steps.length === 0 ? <p className="p-3 text-sm text-ink-muted">No steps returned.</p> : (
        <>
          <ol aria-label={title} className="space-y-3">
            {steps.map((s) => (
              <li key={s.step}>
                <div className="mb-1 flex justify-between gap-3 text-sm"><span className="font-medium">{STEP_LABEL[s.step] ?? humanize(s.step)}</span><span className="tabular text-ink-soft">{formatNumber(s.count)}</span></div>
                <div aria-hidden className="h-2.5 rounded-full bg-navy-50"><div className="h-full rounded-full bg-navy-800" style={{ width: `${(s.count / max) * 100}%` }} /></div>
              </li>))}
          </ol>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">{title} step conversion</caption>
              <thead><tr className="border-b border-line text-left text-xs uppercase text-ink-muted"><th scope="col" className="py-2">Step</th><th scope="col" className="py-2 text-right">Count</th><th scope="col" className="py-2 text-right">Of first step</th><th scope="col" className="py-2 text-right">Of previous step</th></tr></thead>
              <tbody>{steps.map((s) => (
                <tr key={s.step} className="border-b border-line/60"><th scope="row" className="py-2 text-left font-medium">{STEP_LABEL[s.step] ?? humanize(s.step)}</th>
                  <td className="tabular py-2 text-right">{formatNumber(s.count)}</td><td className="tabular py-2 text-right">{formatPct(s.ofFirstPct)}</td><td className="tabular py-2 text-right">{formatPct(s.ofPreviousPct)}</td></tr>))}</tbody>
            </table>
          </div>
        </>
      )}
    </Section>
  );
}

function FunnelsTab({ range }: { range: RangeState }) {
  const funnel = useAnalytics<AnalyticsFunnel>('funnel', range.bounds);
  const journeys = useAnalytics<JourneyStat[]>('journeys', range.bounds);
  const jCols: Column<JourneyStat>[] = [
    { key: 'j', header: 'Journey (first pages visited)', primary: true, cell: (r) => <span className="break-words">{r.journey}</span>, sortValue: (r) => r.journey },
    { key: 's', header: 'Sessions', align: 'right', cell: (r) => formatNumber(r.sessions), sortValue: (r) => toNumber(r.sessions) },
  ];
  return (
    <div className="space-y-4">
      <QBlock query={funnel} label="funnels" rows={2} isEmpty={(f) => !funnelHasData(f)}
        empty={<NoTraffic hint="No funnel steps were recorded for this period, so there is nothing to compare." />}>
        {(f) => (
          <div className="grid gap-4 lg:grid-cols-2">
            <FunnelBlock title="Enquiry funnel" steps={funnelRows(f.enquiry)} />
            <FunnelBlock title="Partner recruitment funnel" steps={funnelRows(f.partner)} />
            <p className="text-sm text-ink-soft lg:col-span-2">Direct contact clicks (phone, WhatsApp, email) in this period: <strong>{formatNumber(f.contact_clicks)}</strong>. Counted separately from the funnel steps.</p>
          </div>
        )}
      </QBlock>
      <Section title="Common visitor journeys" description="The most frequent first pages a session visited, in order.">
        <DataTable label="Visitor journeys" columns={jCols} rows={journeys.data ? asArray<JourneyStat>(journeys.data) : undefined} rowKey={(r) => r.journey} loading={journeys.isPending} error={journeys.error} onRetry={() => void journeys.refetch()}
          emptyTitle="No journeys yet" emptyDescription="No multi-page sessions were recorded in this period." />
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ insights */
function InsightsTab({ range }: { range: RangeState }) {
  const q = useAnalytics<AnalyticsInsights>('insights', range.bounds);
  return (
    <QBlock query={q} label="insights" rows={2}>
      {(raw) => {
        const r = readInsights(raw);
        if (r.insufficient) {
          return (
            <Card><EmptyState icon={<Info className="h-6 w-6" aria-hidden />} title="Not enough data for insights yet"
              description={<>{r.note ?? 'The database withholds insights until the sample is large enough.'}
                {r.minSample !== null && <> Each insight needs at least <strong>{r.minSample}</strong> sessions or events. The threshold is set in <Link className="underline" to="/admin/settings">Settings</Link> (super admin).</>}</>} /></Card>
          );
        }
        return (
          <div className="space-y-3">
            <p className="text-sm text-ink-muted">Shown exactly as calculated by the database. Insights below {r.minSample ?? 'the'} minimum sample are withheld, so a missing insight means too little data, not a lack of change.</p>
            <ul className="space-y-3" aria-label="Insights">
              {r.insights.map((i) => {
                const comparison = describeComparison(i.comparison);
                return (
                  <li key={i.key} className="card p-4 sm:p-5">
                    <p className="font-medium">{i.text}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      <Badge tone="neutral">Sample size {formatNumber(i.sample_size)}</Badge>
                      {comparison ? <span>{comparison}</span> : <span>No comparison period for this insight.</span>}
                    </div>
                    {i.suggestion && <p className="mt-2 text-sm text-ink-soft"><span className="font-semibold">Suggestion from the data:</span> {i.suggestion}</p>}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      }}
    </QBlock>
  );
}
