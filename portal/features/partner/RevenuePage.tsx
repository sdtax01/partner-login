import { useMemo, useState, type FormEvent } from 'react';
import { Gavel, IndianRupee, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatCard } from '@/components/ui/StatCard';
import { StatusPill } from '@/components/ui/Badge';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { Input, Select, TextareaField } from '@/components/ui/FormField';
import { COMMISSION_STATUS_LABEL, COMMISSION_STATUS_TONE } from '@/lib/constants';
import { formatDate, formatInr } from '@/lib/format';
import { KIND_LABEL, basisLabel, canDispute, filterCommissions, totalsFor } from '@/lib/commissions';
import { disputeSchema, validate } from '@/lib/validation';
import type { CommissionEntry, CommissionStatus } from '@/lib/types';
import { useCommissions, useDisputeCommission, useServices } from './api';
import { clientName } from './parts';

const STATUSES = Object.keys(COMMISSION_STATUS_LABEL) as CommissionStatus[];

export default function RevenuePage() {
  const q = useCommissions();
  const services = useServices();
  const [f, setF] = useState({ status: '', service: '', q: '' });
  const [disputing, setDisputing] = useState<CommissionEntry | null>(null);
  const rows = useMemo(() => filterCommissions(q.data ?? [], f), [q.data, f]);
  const totals = useMemo(() => totalsFor(rows), [rows]);
  const filtered = !!(f.status || f.service || f.q.trim());

  const columns: Column<CommissionEntry>[] = [
    { key: 'date', header: 'Date', cell: (e) => formatDate(e.created_at), sortValue: (e) => e.created_at, className: 'whitespace-nowrap' },
    { key: 'client', header: 'Client', primary: true, cell: (e) => clientName(e.client), sortValue: (e) => e.client?.contact_person ?? '' },
    { key: 'service', header: 'Service', cell: (e) => e.service?.name ?? '—', sortValue: (e) => e.service?.name ?? '' },
    { key: 'kind', header: 'Type', cell: (e) => KIND_LABEL[e.kind] },
    { key: 'eligible', header: 'Eligible revenue', align: 'right', cell: (e) => <span className="tabular">{formatInr(e.eligible_amount)}</span>, sortValue: (e) => Number(e.eligible_amount) },
    { key: 'basis', header: 'Basis', align: 'right', cell: (e) => basisLabel(e) || '—' },
    { key: 'share', header: 'Your share', align: 'right', cell: (e) => <span className="tabular font-semibold">{formatInr(e.partner_share)}</span>, sortValue: (e) => Number(e.partner_share) },
    { key: 'paid', header: 'Paid', align: 'right', cell: (e) => <span className="tabular">{formatInr(e.paid_amount)}</span>, sortValue: (e) => Number(e.paid_amount) },
    {
      key: 'status', header: 'Status', sortValue: (e) => e.status,
      cell: (e) => (
        <div>
          <StatusPill label={COMMISSION_STATUS_LABEL[e.status] ?? e.status} tone={COMMISSION_STATUS_TONE[e.status] ?? 'neutral'} />
          {e.status === 'disputed' && e.dispute_reason && <p className="mt-1 max-w-[16rem] whitespace-normal text-xs text-ink-muted">Your reason: {e.dispute_reason}</p>}
          {e.reason && e.kind !== 'commission' && <p className="mt-1 max-w-[16rem] whitespace-normal text-xs text-ink-muted">{e.reason}</p>}
        </div>
      ),
    },
    {
      key: 'action', header: 'Action',
      cell: (e) => e.kind === 'commission' && canDispute(e)
        ? <Button size="sm" variant="secondary" icon={<Gavel className="h-4 w-4" aria-hidden />} onClick={() => setDisputing(e)} aria-label={`Dispute commission for ${clientName(e.client)}`}>Dispute</Button>
        : <span className="text-xs text-ink-muted">—</span>,
    },
  ];

  return (
    <>
      <PageHeader title="Revenue and Commission" description="Every commission entry recorded for you, with its current status. Amounts are calculated and maintained by Shree Digitax; you can raise a dispute if something looks wrong." />

      <section aria-label="Totals for the entries shown" className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label={filtered ? 'Eligible revenue (filtered)' : 'Eligible revenue'} loading={q.isPending} value={formatInr(totals.eligible)} icon={<IndianRupee className="h-4 w-4" />} />
        <StatCard label={filtered ? 'Your share (filtered)' : 'Your share'} loading={q.isPending} value={formatInr(totals.share)} tone="navy" icon={<Wallet className="h-4 w-4" />} />
        <StatCard label={filtered ? 'Paid (filtered)' : 'Paid'} loading={q.isPending} value={formatInr(totals.paid)} hint={`Outstanding on these rows: ${formatInr(Math.round((totals.share - totals.paid) * 100) / 100)}`} />
      </section>

      <Card className="mb-4 p-4">
        <div className="grid gap-3 sm:grid-cols-3" role="search" aria-label="Filter commission entries">
          <div>
            <label htmlFor="rv-q" className="mb-1.5 block text-sm font-semibold">Search</label>
            <Input id="rv-q" type="search" value={f.q} onChange={(e) => setF((s) => ({ ...s, q: e.target.value }))} placeholder="Client, service or status" />
          </div>
          <div>
            <label htmlFor="rv-status" className="mb-1.5 block text-sm font-semibold">Status</label>
            <Select id="rv-status" value={f.status} onChange={(e) => setF((s) => ({ ...s, status: e.target.value }))}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => <option key={s} value={s}>{COMMISSION_STATUS_LABEL[s]}</option>)}
            </Select>
          </div>
          <div>
            <label htmlFor="rv-service" className="mb-1.5 block text-sm font-semibold">Service</label>
            <Select id="rv-service" value={f.service} onChange={(e) => setF((s) => ({ ...s, service: e.target.value }))}>
              <option value="">All services</option>
              {(services.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </div>
        </div>
        {filtered && <p className="mt-3 text-sm text-ink-muted" aria-live="polite">Showing {rows.length} of {q.data?.length ?? 0} entries. <button type="button" className="font-semibold underline" onClick={() => setF({ status: '', service: '', q: '' })}>Clear filters</button></p>}
      </Card>

      <DataTable label="Commission entries" columns={columns} rows={q.isPending ? undefined : rows} rowKey={(e) => e.id} loading={q.isPending} error={q.isError && !q.data ? q.error : undefined} onRetry={() => void q.refetch()}
        emptyTitle={filtered ? 'No entries match your filters' : 'No commission yet'}
        emptyDescription={filtered ? 'Try clearing a filter.' : 'Commission appears here after a client you referred is onboarded and their payment is recorded.'} initialSort={{ key: 'date', dir: 'desc' }} />
      <p className="mt-3 text-xs text-ink-muted">Status names are exactly as recorded by Shree Digitax. Commission is subject to your signed partner agreement and is not guaranteed.</p>

      <DisputeModal entry={disputing} onClose={() => setDisputing(null)} />
    </>
  );
}

function DisputeModal({ entry, onClose }: { entry: CommissionEntry | null; onClose: () => void }) {
  const dispute = useDisputeCommission();
  return (
    <Modal open={!!entry} onClose={onClose} size="sm" dismissible={!dispute.isPending} title="Dispute this commission"
      description={entry ? `${clientName(entry.client)} · ${formatInr(entry.partner_share)}` : undefined}
      footer={<><Button variant="secondary" onClick={onClose} disabled={dispute.isPending}>Cancel</Button><Button type="submit" form="rv-dispute" loading={dispute.isPending}>Raise dispute</Button></>}>
      {entry && <DisputeForm key={entry.id} entry={entry} mutation={dispute} onDone={onClose} />}
    </Modal>
  );
}

function DisputeForm({ entry, mutation, onDone }: { entry: CommissionEntry; mutation: ReturnType<typeof useDisputeCommission>; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = validate(disputeSchema, { reason });
    if (r.errors) { setError(r.errors.reason ?? 'Enter a reason'); return; }
    setError(null);
    mutation.mutate({ id: entry.id, reason: r.data.reason }, { onSuccess: onDone });
  };
  return (
    <form id="rv-dispute" onSubmit={submit} noValidate className="space-y-3">
      <p className="text-sm text-ink-soft">You cannot change commission amounts yourself. Raising a dispute marks this entry as Disputed and notifies Shree Digitax, who will review it.</p>
      <TextareaField label="Why do you disagree?" value={reason} onChange={(e) => setReason(e.target.value)} error={error} rows={4} maxLength={1000} required data-autofocus />
    </form>
  );
}
