import { useId, useState, type ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Table2, BarChart3 } from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Skeleton } from '../ui/Skeleton';

export interface ChartDatum { label: string; value: number }

/** Chart + accessible data-table alternative. The table is a real toggle and is also what screen readers get. */
export function ChartCard({ title, description, data, valueLabel, formatValue, loading, kind = 'bar', emptyText = 'No data yet', action }: {
  title: string; description?: string; data: ChartDatum[] | undefined; valueLabel: string; formatValue: (n: number) => string; loading?: boolean;
  kind?: 'bar' | 'line'; emptyText?: string; action?: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  const has = !!data?.length;
  const summary = has ? `${title}: ${data!.map((d) => `${d.label} ${formatValue(d.value)}`).join(', ')}.` : title;
  return (
    <Card>
      <CardHeader title={title} description={description} action={<div className="flex gap-2">{action}
        {has && !loading && (
          <Button size="sm" variant="ghost" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable} aria-controls={id} icon={asTable ? <BarChart3 className="h-4 w-4" aria-hidden /> : <Table2 className="h-4 w-4" aria-hidden />}>
            {asTable ? 'Show chart' : 'View as table'}
          </Button>)}
      </div>} />
      <div id={id} className="p-5 pt-3">
        {loading ? (
          <div aria-busy="true"><Skeleton className="h-56" /><span role="status" className="sr-only">Loading {title}</span></div>
        ) : !has ? (
          <EmptyState title={emptyText} className="py-8" />
        ) : asTable ? (
          <div className="max-h-64 overflow-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">{title}</caption>
              <thead><tr className="border-b border-line text-left text-xs uppercase text-ink-muted"><th scope="col" className="py-2">Period / item</th><th scope="col" className="py-2 text-right">{valueLabel}</th></tr></thead>
              <tbody>{data!.map((d) => <tr key={d.label} className="border-b border-line/60"><th scope="row" className="py-2 text-left font-medium">{d.label}</th><td className="tabular py-2 text-right">{formatValue(d.value)}</td></tr>)}</tbody>
            </table>
          </div>
        ) : (
          <div role="img" aria-label={summary} className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {kind === 'line' ? (
                <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke="#E4E1D8" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#44536A' }} tickLine={false} axisLine={{ stroke: '#E4E1D8' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#44536A' }} tickLine={false} axisLine={false} width={56} tickFormatter={(v: number) => formatValue(v)} />
                  <Tooltip formatter={(v: number) => [formatValue(v), valueLabel]} contentStyle={{ borderRadius: 12, border: '1px solid #E4E1D8' }} />
                  <Line type="monotone" dataKey="value" stroke="#0F1E36" strokeWidth={2.5} dot={{ r: 3, fill: '#C6A15B', stroke: '#0F1E36' }} isAnimationActive={false} />
                </LineChart>
              ) : (
                <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke="#E4E1D8" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#44536A' }} tickLine={false} axisLine={{ stroke: '#E4E1D8' }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 12, fill: '#44536A' }} tickLine={false} axisLine={false} width={56} tickFormatter={(v: number) => formatValue(v)} />
                  <Tooltip cursor={{ fill: 'rgba(198,161,91,.12)' }} formatter={(v: number) => [formatValue(v), valueLabel]} contentStyle={{ borderRadius: 12, border: '1px solid #E4E1D8' }} />
                  <Bar dataKey="value" fill="#0F1E36" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </Card>
  );
}
