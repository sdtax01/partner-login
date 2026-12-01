import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { StatCard } from '@/components/ui/StatCard';
import { TextField } from '@/components/ui/FormField';
import { useToast } from '@/components/ui/Toast';
import { exportCsv, exportXlsx, toDisplayRows, type ExportColumn } from '@/lib/export';
import { errorMessage } from '@/lib/errors';
import { formatInr, istDateKey } from '@/lib/format';
import { useAdminAccess } from '../AdminContext';
import { REPORT_LIMIT, useReport } from './api';
import { REPORT_COLUMNS, REPORT_TABS, defaultSpan, reportFilename, reportTabAllowed, reportTotals, validateSpan } from './logic';
import { Notice } from './parts';
import type { DateSpan, ReportTab } from './types';

type Row = Record<string, unknown>;

export default function ReportsPage() {
  const access = useAdminAccess();
  const toast = useToast();
  const today = istDateKey();
  const tabs = REPORT_TABS.filter((t) => reportTabAllowed(t.id, (m) => access.can(m)));
  const [tab, setTab] = useState<ReportTab>(tabs[0]?.id ?? 'partners');
  const [draft, setDraft] = useState<DateSpan>(() => defaultSpan(today));
  const [span, setSpan] = useState<DateSpan>(draft);
  const [busy, setBusy] = useState<'csv' | 'xlsx' | null>(null);
  const spanError = validateSpan(draft, today);
  const q = useReport(tab, span, !validateSpan(span, today));
  const columns = REPORT_COLUMNS[tab] as ExportColumn<Row>[];
  const rows = q.data;

  const totals = useMemo(() => (rows ? reportTotals(tab, rows) : []), [tab, rows]);
  const display = useMemo(() => (rows ? toDisplayRows(columns, rows) : []), [columns, rows]);
  const tableRows = useMemo(() => display.map((cells, i) => ({ i, cells })), [display]);
  const tableCols: Column<{ i: number; cells: string[] }>[] = columns.map((c, idx) => ({
    key: String(idx), header: c.header, primary: idx === 0, align: c.kind === 'currency' ? 'right' : 'left',
    cell: (r) => (c.kind === 'currency' ? <span className="tabular whitespace-nowrap">{r.cells[idx] || '—'}</span> : r.cells[idx] || '—'),
    sortValue: (r) => (c.kind === 'currency' ? Number(rows?.[r.i] ? c.value(rows[r.i]!) ?? 0 : 0) : r.cells[idx]),
  }));

  const apply = () => { if (!spanError) setSpan(draft); };
  const run = async (kind: 'csv' | 'xlsx') => {
    if (!rows?.length) return;
    setBusy(kind);
    try {
      const name = reportFilename(tab, span, kind);
      if (kind === 'csv') exportCsv(name, columns, rows);
      else await exportXlsx(name, [{ name: tab, columns, rows } as never], { title: `${REPORT_TABS.find((t) => t.id === tab)?.label} report, ${span.from} to ${span.to}` });
      toast.success(`Exported ${rows.length} row${rows.length === 1 ? '' : 's'}.`);
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(null); }
  };

  if (!tabs.length) return <Notice tone="warning">You do not have access to any report.</Notice>;
  return (
    <>
      <PageHeader title="Reports and exports" description="Live queries over the selected date range. Amounts are exactly as stored; exports contain the rows listed below." />
      <div className="mb-4"><Tabs label="Report type" value={tab} onChange={(v) => setTab(v as ReportTab)} tabs={tabs.map((t) => ({ id: t.id, label: t.label }))} /></div>
      <form className="mb-4 grid gap-3 sm:grid-cols-[repeat(2,minmax(0,12rem))_auto] sm:items-end" noValidate onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <TextField label="From" type="date" max={today} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
        <TextField label="To" type="date" max={today} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} error={spanError} />
        <Button type="submit" disabled={!!spanError} className="sm:mb-0">Run report</Button>
      </form>
      <p className="mb-3 text-sm text-ink-muted">{tab === 'collections' || tab === 'payouts' ? 'Filtered by payment / paid date.' : tab === 'partners' ? 'Filtered by joining date.' : 'Filtered by creation date.'} Showing {span.from} to {span.to}.</p>
      {rows && rows.length >= REPORT_LIMIT && <div className="mb-3"><Notice tone="warning">Only the first {REPORT_LIMIT} rows are loaded. Narrow the date range to see everything.</Notice></div>}
      {totals.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {totals.map((t) => <StatCard key={t.label} label={t.label} value={formatInr(t.value, { fractionDigits: 2 })} loading={q.isPending} />)}
        </div>
      )}
      <div className="mb-3 flex flex-wrap gap-2">
        <Button variant="secondary" icon={<Download className="h-4 w-4" aria-hidden />} disabled={!rows?.length || busy !== null} loading={busy === 'csv'} onClick={() => void run('csv')}>Export CSV</Button>
        <Button variant="secondary" icon={<FileSpreadsheet className="h-4 w-4" aria-hidden />} disabled={!rows?.length || busy !== null} loading={busy === 'xlsx'} onClick={() => void run('xlsx')}>Export Excel</Button>
      </div>
      <Card><div className="p-2 sm:p-4">
        <DataTable label={`${tab} report`} columns={tableCols} rows={rows ? tableRows : undefined} rowKey={(r) => String(r.i)} loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}
          emptyTitle="No records in this range" emptyDescription="Try a wider date range." />
      </div></Card>
    </>
  );
}
