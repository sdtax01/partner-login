import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { FileDown, FileSpreadsheet, FileText, ReceiptText } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatCard } from '@/components/ui/StatCard';
import { StatusPill } from '@/components/ui/Badge';
import { DateRange, validateRange, type DateRangeValue } from '@/components/ui/DateRange';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { ErrorBanner, EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { COMMISSION_STATUS_LABEL, COMMISSION_STATUS_TONE } from '@/lib/constants';
import { errorMessage } from '@/lib/errors';
import { exportStatementCsv, exportStatementPdf, exportStatementXlsx } from '@/lib/export';
import { formatDate, formatDateTime, formatInr, istDateKey } from '@/lib/format';
import { basisLabel, KIND_LABEL } from '@/lib/commissions';
import { statementPresets } from '@/lib/statementRange';
import type { CommissionStatementData, StatementEntry, StatementPayout } from '@/lib/types';
import { useAuth } from '@/auth/context';
import { fetchStatement } from './api';
import { usePartner } from './PartnerContext';

export default function StatementsPage() {
  const { profile } = useAuth();
  const partner = usePartner();
  const toast = useToast();
  const today = istDateKey();
  const presets = statementPresets(today);
  const [range, setRange] = useState<DateRangeValue>(presets[0]!.range);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);
  const gen = useMutation({ mutationFn: (r: DateRangeValue) => fetchStatement(r.from, r.to) });
  const s = gen.data;

  const generate = () => {
    const err = validateRange(range) ?? (range.to > today ? 'The end date cannot be in the future.' : null);
    setRangeError(err);
    if (!err) gen.mutate(range);
  };
  const doExport = async (kind: 'csv' | 'xlsx' | 'pdf') => {
    if (!s) return;
    setExporting(kind);
    try {
      if (kind === 'csv') exportStatementCsv(s);
      else if (kind === 'xlsx') await exportStatementXlsx(s);
      else await exportStatementPdf(s, profile?.full_name ? `${profile.full_name} (${partner.partner_code})` : partner.partner_code);
    } catch (e) {
      toast.error(`Export failed: ${errorMessage(e)}`);
    } finally { setExporting(null); }
  };

  const entryCols: Column<StatementEntry>[] = [
    { key: 'date', header: 'Date', cell: (e) => formatDate(e.date), sortValue: (e) => e.date },
    { key: 'client', header: 'Client', primary: true, cell: (e) => e.client ?? '—', sortValue: (e) => e.client ?? '' },
    { key: 'service', header: 'Service', cell: (e) => e.service ?? '—' },
    { key: 'invoice', header: 'Invoice', cell: (e) => e.invoice_no ?? '—' },
    { key: 'kind', header: 'Type', cell: (e) => KIND_LABEL[e.kind] },
    { key: 'eligible', header: 'Eligible revenue', align: 'right', cell: (e) => <span className="tabular">{formatInr(e.eligible_amount)}</span>, sortValue: (e) => Number(e.eligible_amount) },
    { key: 'basis', header: 'Basis', align: 'right', cell: (e) => basisLabel(e) || '—' },
    { key: 'share', header: 'Your share', align: 'right', cell: (e) => <span className="tabular font-semibold">{formatInr(e.partner_share)}</span>, sortValue: (e) => Number(e.partner_share) },
    { key: 'paid', header: 'Paid', align: 'right', cell: (e) => <span className="tabular">{formatInr(e.paid_amount)}</span>, sortValue: (e) => Number(e.paid_amount) },
    { key: 'status', header: 'Status', cell: (e) => <StatusPill label={COMMISSION_STATUS_LABEL[e.status] ?? e.status} tone={COMMISSION_STATUS_TONE[e.status] ?? 'neutral'} /> },
  ];
  const payoutCols: Column<StatementPayout>[] = [
    { key: 'code', header: 'Payout', primary: true, cell: (p) => p.payout_code },
    { key: 'date', header: 'Paid on', cell: (p) => formatDate(p.paid_on), sortValue: (p) => p.paid_on },
    { key: 'utr', header: 'UTR / reference', cell: (p) => p.utr },
    { key: 'offset', header: 'Offset', align: 'right', cell: (p) => <span className="tabular">{formatInr(p.offset_amount)}</span> },
    { key: 'amount', header: 'Amount', align: 'right', cell: (p) => <span className="tabular font-semibold">{formatInr(p.amount)}</span>, sortValue: (p) => Number(p.amount) },
  ];

  return (
    <>
      <PageHeader title="Commission Statements" description="Generate a statement for any period and download it as CSV, Excel or PDF. Figures come straight from Shree Digitax records." />

      <Card className="mb-6">
        <CardHeader title="Choose a period" description="Dates are India Standard Time. Indian financial year runs 1 April to 31 March." />
        <div className="space-y-4 p-5 pt-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quick periods">
            {presets.map((p) => (
              <Button key={p.id} size="sm" variant="secondary" aria-pressed={range.from === p.range.from && range.to === p.range.to} onClick={() => { setRange(p.range); setRangeError(null); }}>{p.label}</Button>
            ))}
          </div>
          <DateRange value={range} onChange={(v) => { setRange(v); setRangeError(null); }} error={rangeError} max={today} />
          <Button variant="gold" loading={gen.isPending} icon={<ReceiptText className="h-4 w-4" aria-hidden />} onClick={generate}>Generate statement</Button>
        </div>
      </Card>

      <div aria-live="polite">
        {gen.isPending ? (
          <div aria-busy="true" className="space-y-3"><span role="status" className="sr-only">Generating statement</span><Skeleton className="h-24" /><Skeleton className="h-48" /></div>
        ) : gen.isError ? (
          <ErrorBanner error={gen.error} onRetry={generate} />
        ) : !s ? (
          <Card><EmptyState icon={<ReceiptText className="h-6 w-6" aria-hidden />} title="No statement generated yet" description="Choose a period above and select Generate statement." /></Card>
        ) : (
          <Result s={s} entryCols={entryCols} payoutCols={payoutCols} exporting={exporting} onExport={doExport} />
        )}
      </div>
    </>
  );
}

function Result({ s, entryCols, payoutCols, exporting, onExport }: { s: CommissionStatementData; entryCols: Column<StatementEntry>[]; payoutCols: Column<StatementPayout>[]; exporting: string | null; onExport: (k: 'csv' | 'xlsx' | 'pdf') => void }) {
  return (
    <section aria-label="Generated statement" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-muted">Statement for <strong className="text-ink">{formatDate(s.from)} to {formatDate(s.to)}</strong>, generated {formatDateTime(s.generated_at)}.</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" icon={<FileDown className="h-4 w-4" aria-hidden />} loading={exporting === 'csv'} disabled={!!exporting} onClick={() => onExport('csv')}>CSV</Button>
          <Button size="sm" variant="secondary" icon={<FileSpreadsheet className="h-4 w-4" aria-hidden />} loading={exporting === 'xlsx'} disabled={!!exporting} onClick={() => onExport('xlsx')}>Excel</Button>
          <Button size="sm" variant="secondary" icon={<FileText className="h-4 w-4" aria-hidden />} loading={exporting === 'pdf'} disabled={!!exporting} onClick={() => onExport('pdf')}>PDF</Button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Eligible revenue" value={formatInr(s.totals.eligible)} />
        <StatCard label="Your share" value={formatInr(s.totals.partner_share)} tone="navy" />
        <StatCard label="Paid" value={formatInr(s.totals.paid)} />
      </div>
      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Commission entries</h2>
        <DataTable label="Statement entries" columns={entryCols} rows={s.entries} rowKey={(e) => e.id} emptyTitle="No commission entries in this period" emptyDescription="Try a wider date range." initialSort={{ key: 'date', dir: 'asc' }} />
      </div>
      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Payouts</h2>
        <DataTable label="Statement payouts" columns={payoutCols} rows={s.payouts} rowKey={(p) => p.payout_code} emptyTitle="No payouts in this period" />
      </div>
      <p className="text-xs text-ink-muted">Commission is governed by your signed partner agreement and is not guaranteed.</p>
    </section>
  );
}
