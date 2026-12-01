import { useId, useMemo, useState, type ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, ShieldAlert, Table2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { DateRange } from '@/components/ui/DateRange';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { istDateKey } from '@/lib/format';
import { presetRange, previousBounds, toBounds, validateDayRange, type Bounds, type DayRange } from './logic';

/** Loading / error / empty / data wrapper for one query. Stale data stays visible if a refetch fails. */
export function QBlock<T>({ query, label, isEmpty, empty, rows = 3, children }: {
  query: Pick<UseQueryResult<T>, 'data' | 'isPending' | 'error' | 'refetch'>; label: string; isEmpty?: (d: T) => boolean; empty?: ReactNode; rows?: number; children: (d: T) => ReactNode;
}) {
  if (query.isPending) {
    return (
      <div aria-busy="true" className="space-y-3 p-4">
        <span role="status" className="sr-only">Loading {label}</span>
        {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-12" />)}
      </div>
    );
  }
  if (query.error && query.data === undefined) return <ErrorState error={query.error} onRetry={() => void query.refetch()} title={`We could not load ${label}`} />;
  const d = query.data as T;
  if (isEmpty?.(d)) return <>{empty ?? <EmptyState title={`No ${label} yet`} />}</>;
  return <>{children(d)}</>;
}

export function NoAccess({ title = 'You do not have access to this section', children }: { title?: string; children?: ReactNode }) {
  return <Card><EmptyState icon={<ShieldAlert className="h-6 w-6" aria-hidden />} title={title} description={children ?? 'Ask a super admin to grant the module you need.'} /></Card>;
}

/** Date range + presets (+ optional comparison). Owns validation; `bounds` is null while the range is invalid. */
export function useRangeState(initialDays = 30) {
  const [range, setRange] = useState<DayRange>(() => presetRange(initialDays));
  const [compare, setCompare] = useState(true);
  const error = validateDayRange(range);
  const bounds = useMemo<Bounds | null>(() => toBounds(range), [range]);
  const prev = useMemo(() => (bounds ? previousBounds(bounds) : null), [bounds]);
  return { range, setRange, compare, setCompare, error, bounds, prev };
}

export function RangeBar({ state, showCompare = true }: { state: ReturnType<typeof useRangeState>; showCompare?: boolean }) {
  const id = useId();
  const today = istDateKey();
  return (
    <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:flex-wrap sm:items-end">
      <DateRange value={state.range} onChange={state.setRange} error={state.error} max={today} label="Period (IST days)" />
      <div role="group" aria-label="Quick ranges" className="flex flex-wrap gap-2">
        {[7, 30, 90].map((d) => (
          <Button key={d} size="sm" variant="secondary" onClick={() => state.setRange(presetRange(d))}>Last {d} days</Button>
        ))}
      </div>
      {showCompare && (
        <div className="flex min-h-[44px] items-center gap-2 sm:ml-auto">
          <input id={id} type="checkbox" className="h-5 w-5 accent-navy-900" checked={state.compare} onChange={(e) => state.setCompare(e.target.checked)} />
          <label htmlFor={id} className="text-sm font-medium">Compare with previous period</label>
        </div>
      )}
    </div>
  );
}

/** role=switch toggle with a visible text state (never colour alone). */
export function Switch({ checked, onChange, label, disabled, busy }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; busy?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled || busy} onClick={() => onChange(!checked)}
      className={cn('inline-flex min-h-[44px] items-center gap-2 rounded-full px-1 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60')}>
      <span aria-hidden className={cn('relative h-6 w-11 rounded-full border transition-colors motion-reduce:transition-none', checked ? 'border-navy-900 bg-navy-900' : 'border-navy-300 bg-white')}>
        <span className={cn('absolute top-0.5 h-4.5 w-4.5 rounded-full transition-transform motion-reduce:transition-none', checked ? 'translate-x-5 bg-white' : 'translate-x-0.5 bg-navy-400')} style={{ height: 18, width: 18 }} />
      </span>
      {checked ? 'On' : 'Off'}
    </button>
  );
}

export interface SeriesDef { key: string; label: string; color: string; dash?: string }
/** Series styles differ by colour AND dash pattern so they stay distinguishable without colour. */
export const SERIES_STYLE: Array<Pick<SeriesDef, 'color' | 'dash'>> = [{ color: '#0F1E36' }, { color: '#9A6B12', dash: '6 4' }, { color: '#2F6B9A', dash: '2 3' }];

/** Multi-series line chart with a data-table alternative and a text summary for assistive tech. */
export function SeriesChart({ title, description, data, series, formatValue, loading, emptyText = 'No data for this period', note }: {
  title: string; description?: string; data: Array<{ label: string } & Record<string, string | number | null>> | undefined; series: SeriesDef[];
  formatValue: (n: number) => string; loading?: boolean; emptyText?: string; note?: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  const has = !!data?.length;
  const summary = has ? `${title}. ${series.map((s) => {
    const vals = data!.map((d) => Number(d[s.key] ?? 0));
    return `${s.label}: total ${formatValue(vals.reduce((a, b) => a + b, 0))}, highest ${formatValue(Math.max(...vals))}`;
  }).join('. ')}. A table view is available.` : title;
  return (
    <Card>
      <CardHeader title={title} description={description} action={has && !loading ? (
        <Button size="sm" variant="ghost" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable} aria-controls={id} icon={asTable ? <BarChart3 className="h-4 w-4" aria-hidden /> : <Table2 className="h-4 w-4" aria-hidden />}>
          {asTable ? 'Show chart' : 'View as table'}
        </Button>) : undefined} />
      <div id={id} className="p-5 pt-3">
        {loading ? (
          <div aria-busy="true"><Skeleton className="h-56" /><span role="status" className="sr-only">Loading {title}</span></div>
        ) : !has ? (
          <EmptyState title={emptyText} className="py-8" />
        ) : asTable ? (
          <div className="max-h-72 overflow-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">{title}</caption>
              <thead><tr className="border-b border-line text-left text-xs uppercase text-ink-muted"><th scope="col" className="py-2">Period</th>{series.map((s) => <th key={s.key} scope="col" className="py-2 text-right">{s.label}</th>)}</tr></thead>
              <tbody>{data!.map((d) => (
                <tr key={d.label} className="border-b border-line/60"><th scope="row" className="py-2 text-left font-medium">{d.label}</th>
                  {series.map((s) => <td key={s.key} className="tabular py-2 text-right">{d[s.key] === null || d[s.key] === undefined ? '—' : formatValue(Number(d[s.key]))}</td>)}</tr>))}</tbody>
            </table>
          </div>
        ) : (
          <>
            <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft" aria-label="Legend">
              {series.map((s) => (
                <li key={s.key} className="flex items-center gap-1.5">
                  <svg width="26" height="8" aria-hidden><line x1="0" y1="4" x2="26" y2="4" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dash} /></svg>{s.label}
                </li>))}
            </ul>
            <div role="img" aria-label={summary} className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke="#E4E1D8" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#44536A' }} tickLine={false} axisLine={{ stroke: '#E4E1D8' }} interval="preserveStartEnd" minTickGap={24} />
                  <YAxis tick={{ fontSize: 12, fill: '#44536A' }} tickLine={false} axisLine={false} width={48} allowDecimals={false} tickFormatter={(v: number) => formatValue(v)} />
                  <Tooltip formatter={(v: number, name: string) => [formatValue(v), name]} contentStyle={{ borderRadius: 12, border: '1px solid #E4E1D8' }} />
                  {series.map((s) => <Line key={s.key} name={s.label} type="monotone" dataKey={s.key} stroke={s.color} strokeDasharray={s.dash} strokeWidth={2.25} dot={data!.length <= 31 ? { r: 2.5 } : false} connectNulls={false} isAnimationActive={false} />)}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
        {note && <p className="mt-3 text-xs text-ink-muted">{note}</p>}
      </div>
    </Card>
  );
}

/** Small section card with a heading, used to group tables. */
export function Section({ title, description, action, children }: { title: string; description?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return <Card><CardHeader title={title} description={description} action={action} /><div className="p-2 pt-3 sm:p-4">{children}</div></Card>;
}

/** Horizontal share bars where every bar carries its number and share as text. */
export function ShareBars({ label, items, format }: { label: string; items: Array<{ name: string; value: number }>; format?: (n: number) => string }) {
  const total = items.reduce((a, b) => a + b.value, 0);
  const max = Math.max(1, ...items.map((i) => i.value));
  const f = format ?? ((n: number) => String(n));
  return (
    <ul aria-label={label} className="space-y-2.5">
      {items.map((i) => (
        <li key={i.name}>
          <div className="mb-1 flex justify-between gap-3 text-sm"><span className="min-w-0 break-words font-medium">{i.name}</span><span className="tabular shrink-0 text-ink-soft">{f(i.value)}{total > 0 ? ` · ${Math.round((i.value / total) * 100)}%` : ''}</span></div>
          <div aria-hidden className="h-2.5 rounded-full bg-navy-50"><div className="h-full rounded-full bg-navy-800" style={{ width: `${(i.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
