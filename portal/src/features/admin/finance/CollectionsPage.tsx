import { useMemo, useState } from 'react';
import { BadgeCheck, FilePlus2, HandCoins, Undo2, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { StatusPill } from '@/components/ui/Badge';
import { StatCard } from '@/components/ui/StatCard';
import { SelectField, TextField, TextareaField } from '@/components/ui/FormField';
import { useToast } from '@/components/ui/Toast';
import { AppError } from '@/lib/errors';
import { formatDate, formatInr, istDateKey } from '@/lib/format';
import type { Tone } from '@/lib/constants';
import { SearchBox, AsyncConfirm, ReasonDialog } from '../parts';
import { useClientPicks, useCreateInvoice, useInvoices, usePayments, useRecordPayment, useRejectPayment, useVerifyPayment } from './api';
import { clientLabel, invoicePayload, paymentPayload, PAYMENT_METHODS, refundPayload, validateInvoice, validatePayment, validateRefund, type InvoiceForm, type PaymentForm } from './logic';
import { ClientSelect, FormDialog, Notice, money } from './parts';
import type { InvoiceRow, PaymentRow, PaymentStatus } from './types';

const PAY_TONE: Record<PaymentStatus, Tone> = { pending_verification: 'warning', verified: 'success', rejected: 'neutral' };
const PAY_LABEL: Record<PaymentStatus, string> = { pending_verification: 'Awaiting verification', verified: 'Verified', rejected: 'Rejected' };
const EMPTY_INV: InvoiceForm = { client_id: '', gross_fee: '', discount_amount: '', gst_amount: '', notes: '' };
const emptyPay = (): PaymentForm => ({ client_id: '', invoice_id: '', gross_amount: '', gst_amount: '', other_exclusions: '', payment_date: istDateKey(), method: '', reference: '', notes: '' });

export default function CollectionsPage() {
  const [tab, setTab] = useState<'payments' | 'invoices'>('payments');
  const [text, setText] = useState('');
  const invoices = useInvoices();
  const payments = usePayments();
  const [invOpen, setInvOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const awaiting = (payments.data ?? []).filter((p) => p.status === 'pending_verification').length;

  const t = text.trim().toLowerCase();
  const invRows = useMemo(() => (invoices.data ?? []).filter((r) => !t || `${r.invoice_no} ${r.client?.contact_person ?? ''} ${r.client?.business_name ?? ''}`.toLowerCase().includes(t)), [invoices.data, t]);
  const payRows = useMemo(() => (payments.data ?? []).filter((r) => !t || `${r.reference ?? ''} ${r.invoice?.invoice_no ?? ''} ${r.client?.contact_person ?? ''} ${r.client?.business_name ?? ''}`.toLowerCase().includes(t)), [payments.data, t]);

  return (
    <>
      <PageHeader title="Revenue and collections" description="Invoices and payments. Verifying a payment calculates the partner commission on the server."
        actions={<>
          <Button variant="secondary" icon={<FilePlus2 className="h-4 w-4" aria-hidden />} onClick={() => setInvOpen(true)}>New invoice</Button>
          <Button icon={<HandCoins className="h-4 w-4" aria-hidden />} onClick={() => setPayOpen(true)}>Record payment</Button>
        </>} />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:max-w-md">
        <StatCard label="Awaiting verification" value={awaiting} loading={payments.isPending} tone={awaiting ? 'gold' : 'default'} />
        <StatCard label="Invoices" value={invoices.data?.length ?? 0} loading={invoices.isPending} />
      </div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs label="Collections view" value={tab} onChange={(v) => setTab(v as typeof tab)} tabs={[{ id: 'payments', label: 'Payments', count: payments.data?.length }, { id: 'invoices', label: 'Invoices', count: invoices.data?.length }]} />
        <SearchBox value={text} onChange={setText} label="Search" placeholder="Client, invoice or reference" />
      </div>
      <Card><div className="p-2 sm:p-4">
        {tab === 'payments'
          ? <PaymentsTable rows={payments.data ? payRows : undefined} loading={payments.isPending} error={payments.error} onRetry={() => void payments.refetch()} />
          : <InvoicesTable rows={invoices.data ? invRows : undefined} loading={invoices.isPending} error={invoices.error} onRetry={() => void invoices.refetch()} />}
      </div></Card>
      <InvoiceDialog open={invOpen} onClose={() => setInvOpen(false)} />
      <PaymentDialog open={payOpen} onClose={() => setPayOpen(false)} invoices={invoices.data ?? []} />
    </>
  );
}

function InvoicesTable({ rows, loading, error, onRetry }: { rows: InvoiceRow[] | undefined; loading: boolean; error: unknown; onRetry: () => void }) {
  const cols: Column<InvoiceRow>[] = [
    { key: 'n', header: 'Invoice', primary: true, cell: (r) => <span className="font-medium">{r.invoice_no}</span>, sortValue: (r) => r.invoice_no },
    { key: 'c', header: 'Client', cell: (r) => clientLabel(r.client), sortValue: (r) => r.client?.contact_person ?? '' },
    { key: 'd', header: 'Issued', cell: (r) => formatDate(r.issued_on), sortValue: (r) => r.issued_on },
    { key: 'g', header: 'Fee', align: 'right', hideOnMobile: true, cell: (r) => money(r.gross_fee), sortValue: (r) => r.gross_fee },
    { key: 'x', header: 'Discount', align: 'right', hideOnMobile: true, cell: (r) => money(r.discount_amount) },
    { key: 'e', header: 'Net (eligible base)', align: 'right', cell: (r) => money(r.net_amount), sortValue: (r) => r.net_amount },
    { key: 'gst', header: 'GST', align: 'right', hideOnMobile: true, cell: (r) => money(r.gst_amount) },
    { key: 't', header: 'Total', align: 'right', cell: (r) => money(r.total_amount), sortValue: (r) => r.total_amount },
    { key: 's', header: 'Status', cell: (r) => <StatusPill label={r.status === 'issued' ? 'Issued' : 'Cancelled'} tone={r.status === 'issued' ? 'success' : 'neutral'} /> },
  ];
  return <DataTable label="Invoices" columns={cols} rows={rows} rowKey={(r) => r.id} loading={loading} error={error} onRetry={onRetry} initialSort={{ key: 'd', dir: 'desc' }} emptyTitle="No invoices" emptyDescription="Create an invoice for a client to start collecting." />;
}

function PaymentsTable({ rows, loading, error, onRetry }: { rows: PaymentRow[] | undefined; loading: boolean; error: unknown; onRetry: () => void }) {
  const toast = useToast();
  const verify = useVerifyPayment();
  const reject = useRejectPayment();
  const [toVerify, setToVerify] = useState<PaymentRow | null>(null);
  const [toReject, setToReject] = useState<PaymentRow | null>(null);
  const [toRefund, setToRefund] = useState<PaymentRow | null>(null);

  const cols: Column<PaymentRow>[] = [
    { key: 'd', header: 'Date', primary: true, cell: (r) => formatDate(r.payment_date), sortValue: (r) => r.payment_date },
    { key: 'c', header: 'Client', cell: (r) => <>{clientLabel(r.client)}{r.kind === 'refund' && <span className="ml-1 text-xs font-semibold text-danger-700">(refund)</span>}</>, sortValue: (r) => r.client?.contact_person ?? '' },
    { key: 'i', header: 'Invoice', hideOnMobile: true, cell: (r) => r.invoice?.invoice_no ?? '—' },
    { key: 'g', header: 'Gross', align: 'right', cell: (r) => money(r.gross_amount), sortValue: (r) => r.gross_amount },
    { key: 'gst', header: 'GST', align: 'right', hideOnMobile: true, cell: (r) => money(r.gst_amount) },
    { key: 'ex', header: 'Exclusions', align: 'right', hideOnMobile: true, cell: (r) => money(r.other_exclusions) },
    { key: 'el', header: 'Eligible', align: 'right', cell: (r) => money(r.eligible_amount), sortValue: (r) => r.eligible_amount },
    { key: 'm', header: 'Method / ref', hideOnMobile: true, cell: (r) => [r.method, r.reference].filter(Boolean).join(' · ') || '—' },
    { key: 's', header: 'Status', cell: (r) => <StatusPill label={PAY_LABEL[r.status]} tone={PAY_TONE[r.status]} />, sortValue: (r) => r.status },
    {
      key: 'a', header: 'Actions', cell: (r) => (
        <div className="flex flex-wrap gap-2">
          {r.status === 'pending_verification' && <>
            <Button size="sm" icon={<BadgeCheck className="h-4 w-4" aria-hidden />} onClick={() => setToVerify(r)}>Verify</Button>
            <Button size="sm" variant="secondary" icon={<XCircle className="h-4 w-4" aria-hidden />} onClick={() => setToReject(r)}>Reject</Button>
          </>}
          {r.status === 'verified' && r.kind === 'payment' && <Button size="sm" variant="secondary" icon={<Undo2 className="h-4 w-4" aria-hidden />} onClick={() => setToRefund(r)}>Refund</Button>}
        </div>
      ),
    },
  ];

  return (
    <>
      <DataTable label="Payments" columns={cols} rows={rows} rowKey={(r) => r.id} loading={loading} error={error} onRetry={onRetry} initialSort={{ key: 'd', dir: 'desc' }} emptyTitle="No payments recorded" emptyDescription="Record a payment received from a client. It stays unverified until someone verifies it." />

      <AsyncConfirm open={!!toVerify} onClose={() => setToVerify(null)} title="Verify this payment?" confirmLabel="Verify payment"
        message={toVerify ? <>Verify {formatInrText(toVerify.gross_amount)} from {clientLabel(toVerify.client)} (eligible {formatInrText(toVerify.eligible_amount)}). The server will create the partner commission entry, which then waits for approval. A verified payment cannot be edited or deleted.</> : undefined}
        onConfirm={async () => {
          if (!toVerify) return;
          const entry = await verify.mutateAsync(toVerify.id);
          toast.success(entry ? 'Payment verified. A commission entry was created and is pending approval.' : 'Payment verified. No commission entry was created for this payment.');
        }} />

      <ReasonDialog open={!!toReject} onClose={() => setToReject(null)} title="Reject this payment?" confirmLabel="Reject payment" danger minLength={5}
        description={toReject ? `${formatInrText(toReject.gross_amount)} from ${clientLabel(toReject.client)}. No commission will be created.` : undefined}
        onConfirm={async (reason) => { if (toReject) { await reject.mutateAsync({ id: toReject.id, reason }); toast.success('Payment rejected.'); } }} />

      <RefundDialog payment={toRefund} onClose={() => setToRefund(null)} />
    </>
  );
}
const formatInrText = (v: unknown) => formatInr(v, { fractionDigits: 2 });

function InvoiceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const clients = useClientPicks();
  const create = useCreateInvoice();
  const toast = useToast();
  const [f, setF] = useState<InvoiceForm>(EMPTY_INV);
  const [errs, setErrs] = useState<ReturnType<typeof validateInvoice>>({});
  const set = (k: keyof InvoiceForm) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const close = () => { setF(EMPTY_INV); setErrs({}); onClose(); };
  return (
    <FormDialog open={open} onClose={close} title="New invoice" description="The invoice number is assigned by the system. Net amount and total are calculated by the database." submitLabel="Create invoice"
      onSubmit={async () => {
        const e = validateInvoice(f); setErrs(e);
        if (Object.keys(e).length) throw new AppError('Please correct the highlighted fields.', 'validation');
        const svc = clients.data?.find((c) => c.id === f.client_id)?.service_id ?? null;
        await create.mutateAsync(invoicePayload(f, svc));
        toast.success('Invoice created.');
      }}>
      <ClientSelect clients={clients.data} loading={clients.isPending} value={f.client_id} onChange={set('client_id')} error={errs.client_id} />
      {clients.error && <p role="alert" className="text-sm text-danger-700">Could not load clients. Close and reopen to retry.</p>}
      <div className="grid gap-3 sm:grid-cols-3">
        <TextField label="Fee" required inputMode="decimal" value={f.gross_fee} onChange={(e) => set('gross_fee')(e.target.value)} error={errs.gross_fee} />
        <TextField label="Discount" inputMode="decimal" value={f.discount_amount} onChange={(e) => set('discount_amount')(e.target.value)} error={errs.discount_amount} />
        <TextField label="GST" inputMode="decimal" value={f.gst_amount} onChange={(e) => set('gst_amount')(e.target.value)} error={errs.gst_amount} />
      </div>
      <TextareaField label="Notes (optional)" rows={2} maxLength={500} value={f.notes} onChange={(e) => set('notes')(e.target.value)} error={errs.notes} />
    </FormDialog>
  );
}

function PaymentDialog({ open, onClose, invoices }: { open: boolean; onClose: () => void; invoices: InvoiceRow[] }) {
  const clients = useClientPicks();
  const record = useRecordPayment();
  const toast = useToast();
  const [f, setF] = useState<PaymentForm>(emptyPay);
  const [errs, setErrs] = useState<ReturnType<typeof validatePayment>>({});
  const set = (k: keyof PaymentForm) => (v: string) => setF((s) => ({ ...s, [k]: v, ...(k === 'client_id' ? { invoice_id: '' } : {}) }));
  const close = () => { setF(emptyPay()); setErrs({}); onClose(); };
  const open_ = invoices.filter((i) => i.client_id === f.client_id && i.status === 'issued');
  return (
    <FormDialog open={open} onClose={close} title="Record payment" size="lg"
      description="Payments start as unverified. Leave GST blank to let the database apportion it from the invoice. The eligible amount is calculated by the database." submitLabel="Record payment"
      onSubmit={async () => {
        const e = validatePayment(f, istDateKey()); setErrs(e);
        if (Object.keys(e).length) throw new AppError('Please correct the highlighted fields.', 'validation');
        await record.mutateAsync(paymentPayload(f));
        toast.success('Payment recorded. It is awaiting verification.');
      }}>
      <ClientSelect clients={clients.data} loading={clients.isPending} value={f.client_id} onChange={set('client_id')} error={errs.client_id} />
      <SelectField label="Invoice (optional)" value={f.invoice_id} onChange={(e) => set('invoice_id')(e.target.value)} disabled={!f.client_id} hint={f.client_id && !open_.length ? 'This client has no open invoices.' : undefined}>
        <option value="">Not linked to an invoice</option>
        {open_.map((i) => <option key={i.id} value={i.id}>{i.invoice_no} · total {formatInrText(i.total_amount)}</option>)}
      </SelectField>
      <div className="grid gap-3 sm:grid-cols-3">
        <TextField label="Amount received" required inputMode="decimal" value={f.gross_amount} onChange={(e) => set('gross_amount')(e.target.value)} error={errs.gross_amount} />
        <TextField label="GST included" inputMode="decimal" value={f.gst_amount} onChange={(e) => set('gst_amount')(e.target.value)} error={errs.gst_amount} />
        <TextField label="Other exclusions" inputMode="decimal" value={f.other_exclusions} onChange={(e) => set('other_exclusions')(e.target.value)} error={errs.other_exclusions} hint="Govt fees, reimbursements" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <TextField label="Payment date" required type="date" max={istDateKey()} value={f.payment_date} onChange={(e) => set('payment_date')(e.target.value)} error={errs.payment_date} />
        <SelectField label="Method" required value={f.method} onChange={(e) => set('method')(e.target.value)} error={errs.method}>
          <option value="">Choose…</option>{PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
        </SelectField>
        <TextField label="Reference / UTR" maxLength={100} value={f.reference} onChange={(e) => set('reference')(e.target.value)} error={errs.reference} />
      </div>
      <TextareaField label="Notes (optional)" rows={2} maxLength={500} value={f.notes} onChange={(e) => set('notes')(e.target.value)} />
    </FormDialog>
  );
}

function RefundDialog({ payment, onClose }: { payment: PaymentRow | null; onClose: () => void }) {
  const record = useRecordPayment();
  const toast = useToast();
  const [f, setF] = useState({ amount: '', date: istDateKey(), reference: '', reason: '' });
  const [errs, setErrs] = useState<ReturnType<typeof validateRefund>>({});
  const [reasonErr, setReasonErr] = useState<string | null>(null);
  const close = () => { setF({ amount: '', date: istDateKey(), reference: '', reason: '' }); setErrs({}); setReasonErr(null); onClose(); };
  return (
    <FormDialog open={!!payment} onClose={close} title="Record a refund" submitLabel="Record refund" danger
      description={payment ? `Against the payment of ${formatInrText(payment.gross_amount)} from ${clientLabel(payment.client)}. Once verified, a refund reduces the partner's commission through a reversal entry.` : undefined}
      onSubmit={async () => {
        if (!payment) return;
        const e = validateRefund(f, payment, istDateKey()); setErrs(e);
        const r = f.reason.trim().length < 5 ? 'A reason is required (at least 5 characters).' : null; setReasonErr(r);
        if (Object.keys(e).length || r) throw new AppError('Please correct the highlighted fields.', 'validation');
        await record.mutateAsync(refundPayload(payment, f));
        toast.success('Refund recorded. It is awaiting verification.');
      }}>
      <Notice tone="warning">GST and exclusions are apportioned from the original payment by the database.</Notice>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Refund amount" required inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} error={errs.amount} />
        <TextField label="Refund date" required type="date" max={istDateKey()} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} error={errs.date} />
      </div>
      <TextField label="Reference (optional)" value={f.reference} maxLength={100} onChange={(e) => setF({ ...f, reference: e.target.value })} />
      <TextareaField label="Reason" required rows={2} maxLength={500} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} error={reasonErr} />
    </FormDialog>
  );
}
