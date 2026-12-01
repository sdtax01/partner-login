import { useMemo, useState } from 'react';
import { CheckCheck, Landmark, ListChecks, SlidersHorizontal } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { StatusPill } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { SelectField, TextField, TextareaField } from '@/components/ui/FormField';
import { useToast } from '@/components/ui/Toast';
import { COMMISSION_STATUS_LABEL, COMMISSION_STATUS_TONE } from '@/lib/constants';
import { AppError } from '@/lib/errors';
import { formatDate, formatDateTime, formatInr, istDateKey } from '@/lib/format';
import { useAdminAccess } from '../AdminContext';
import { AsyncConfirm, SearchBox } from '../parts';
import { LEDGER_LIMIT, useAdjustCommission, useApproveCommissions, useCreatePayout, useLedger, useClientPicks, usePartnerPicks, usePayoutItems, usePayouts, useResolveDispute } from './api';
import { ENTRY_FILTERS, clientLabel, entryFilterLabel, filterEntries, isApprovable, partnerBalances, partnerLabel, payoutArgs, parseSigned, validateAdjustment, validatePayout, type EntryFilter, type PartnerBalance, type PayoutForm } from './logic';
import { Notice, money } from './parts';
import { ReasonDialog } from '../parts';
import type { LedgerEntry, PayoutRow } from './types';

type View = 'entries' | 'disputes' | 'payouts';
const inr = (v: unknown) => formatInr(v, { fractionDigits: 2 });

export default function CommissionsPage() {
  const ledger = useLedger();
  const payouts = usePayouts();
  const { isSuperAdmin } = useAdminAccess();
  const [view, setView] = useState<View>('entries');
  const [adjustOpen, setAdjustOpen] = useState(false);
  const disputes = (ledger.data ?? []).filter((e) => e.status === 'disputed');

  return (
    <>
      <PageHeader title="Commissions and payouts" description="Approve commission entries, resolve disputes and record payouts. Commission amounts are calculated by the database, never in the browser."
        actions={isSuperAdmin ? <Button variant="secondary" icon={<SlidersHorizontal className="h-4 w-4" aria-hidden />} onClick={() => setAdjustOpen(true)}>Adjustment</Button> : undefined} />
      {ledger.data && ledger.data.length >= LEDGER_LIMIT && <div className="mb-3"><Notice tone="warning">Only the latest {LEDGER_LIMIT} ledger entries are loaded here, so partner balances may be incomplete. The database still checks every payout.</Notice></div>}
      <div className="mb-4">
        <Tabs label="Commission views" value={view} onChange={(v) => setView(v as View)}
          tabs={[{ id: 'entries', label: 'Entries' }, { id: 'disputes', label: 'Disputes', count: ledger.data ? disputes.length : undefined }, { id: 'payouts', label: 'Payouts' }]} />
      </div>
      {view === 'entries' && <EntriesView ledger={ledger.data} loading={ledger.isPending} error={ledger.error} onRetry={() => void ledger.refetch()} />}
      {view === 'disputes' && <DisputesView rows={ledger.data ? disputes : undefined} loading={ledger.isPending} error={ledger.error} onRetry={() => void ledger.refetch()} />}
      {view === 'payouts' && <PayoutsView ledger={ledger.data} payouts={payouts.data} loading={ledger.isPending || payouts.isPending} error={ledger.error ?? payouts.error} onRetry={() => { void ledger.refetch(); void payouts.refetch(); }} canPay={isSuperAdmin} />}
      <AdjustDialog open={adjustOpen} onClose={() => setAdjustOpen(false)} />
    </>
  );
}

const statusCell = (r: LedgerEntry) => <StatusPill label={COMMISSION_STATUS_LABEL[r.status]} tone={COMMISSION_STATUS_TONE[r.status]} />;
const kindLabel = { commission: 'Commission', reversal: 'Reversal', adjustment: 'Adjustment' } as const;

function EntriesView({ ledger, loading, error, onRetry }: { ledger: LedgerEntry[] | undefined; loading: boolean; error: unknown; onRetry: () => void }) {
  const [filter, setFilter] = useState<EntryFilter>('pending_verification');
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState(false);
  const approve = useApproveCommissions();
  const toast = useToast();
  const rows = useMemo(() => filterEntries(ledger ?? [], filter, text), [ledger, filter, text]);
  const approvable = rows.filter(isApprovable);
  const chosen = approvable.filter((r) => picked.has(r.id));
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allOn = approvable.length > 0 && chosen.length === approvable.length;

  const cols: Column<LedgerEntry>[] = [
    {
      key: 'sel', header: 'Select', hideOnMobile: false,
      cell: (r) => (isApprovable(r) ? <input type="checkbox" className="h-5 w-5 accent-navy-900" checked={picked.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Select commission for ${clientLabel(r.client)}`} /> : null),
    },
    { key: 'd', header: 'Created', primary: true, cell: (r) => formatDate(r.created_at), sortValue: (r) => r.created_at },
    { key: 'p', header: 'Partner', cell: (r) => partnerLabel(r.partner), sortValue: (r) => r.partner?.profile?.full_name ?? '' },
    { key: 'c', header: 'Client', hideOnMobile: true, cell: (r) => clientLabel(r.client) },
    { key: 'k', header: 'Type', hideOnMobile: true, cell: (r) => kindLabel[r.kind] },
    { key: 'e', header: 'Eligible', align: 'right', hideOnMobile: true, cell: (r) => money(r.eligible_amount), sortValue: (r) => r.eligible_amount },
    { key: 'b', header: 'Basis', hideOnMobile: true, cell: (r) => (r.share_type === 'percent' ? `${r.pct_snapshot ?? ''}%` : r.share_type === 'fixed' ? 'Fixed' : '—') },
    { key: 'co', header: 'Company', align: 'right', hideOnMobile: true, cell: (r) => money(r.company_share) },
    { key: 's', header: 'Partner share', align: 'right', cell: (r) => money(r.partner_share), sortValue: (r) => r.partner_share },
    { key: 'pa', header: 'Paid', align: 'right', hideOnMobile: true, cell: (r) => money(r.paid_amount) },
    { key: 'st', header: 'Status', cell: statusCell, sortValue: (r) => r.status },
  ];

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <SelectField label="Status" wrapperClassName="sm:w-60" value={filter} onChange={(e) => { setFilter(e.target.value as EntryFilter); setPicked(new Set()); }}>
          {ENTRY_FILTERS.map((f) => <option key={f} value={f}>{entryFilterLabel(f)}</option>)}
        </SelectField>
        <SearchBox value={text} onChange={setText} label="Search entries" placeholder="Partner or client" />
        <div className="flex gap-2 sm:ml-auto">
          {approvable.length > 0 && <Button variant="secondary" onClick={() => setPicked(allOn ? new Set() : new Set(approvable.map((r) => r.id)))}>{allOn ? 'Clear selection' : `Select all ${approvable.length}`}</Button>}
          <Button icon={<CheckCheck className="h-4 w-4" aria-hidden />} disabled={!chosen.length} onClick={() => setConfirm(true)}>Approve{chosen.length ? ` (${chosen.length})` : ''}</Button>
        </div>
      </div>
      <Card><div className="p-2 sm:p-4">
        <DataTable label="Commission entries" columns={cols} rows={ledger ? rows : undefined} rowKey={(r) => r.id} loading={loading} error={error} onRetry={onRetry} initialSort={{ key: 'd', dir: 'desc' }}
          emptyTitle={filter === 'pending_verification' ? 'Nothing waiting for approval' : 'No entries'} emptyDescription="Entries appear here when a client payment is verified." />
      </div></Card>
      <AsyncConfirm open={confirm} onClose={() => setConfirm(false)} title={`Approve ${chosen.length} commission${chosen.length === 1 ? '' : 's'}?`} confirmLabel="Approve"
        message={<>Total partner share {inr(chosen.reduce((a, r) => a + Math.round(Number(r.partner_share) * 100), 0) / 100)}. After approval (and any hold period) the amounts become payable. The server only approves entries that are still pending.</>}
        onConfirm={async () => { const n = await approve.mutateAsync(chosen.map((r) => r.id)); setPicked(new Set()); toast.success(`${n} commission${n === 1 ? '' : 's'} approved.`); }} />
    </>
  );
}

function DisputesView({ rows, loading, error, onRetry }: { rows: LedgerEntry[] | undefined; loading: boolean; error: unknown; onRetry: () => void }) {
  const resolve = useResolveDispute();
  const toast = useToast();
  const [target, setTarget] = useState<{ row: LedgerEntry; restore: boolean } | null>(null);
  const cols: Column<LedgerEntry>[] = [
    { key: 'p', header: 'Partner', primary: true, cell: (r) => partnerLabel(r.partner) },
    { key: 'c', header: 'Client', cell: (r) => clientLabel(r.client) },
    { key: 's', header: 'Share', align: 'right', cell: (r) => money(r.partner_share), sortValue: (r) => r.partner_share },
    { key: 'r', header: 'Dispute reason', cell: (r) => <span className="break-words">{r.dispute_reason || 'No reason given'}</span> },
    { key: 'a', header: 'Resolve', cell: (r) => (
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => setTarget({ row: r, restore: true })}>Restore entry</Button>
        <Button size="sm" variant="danger" onClick={() => setTarget({ row: r, restore: false })}>Reverse entry</Button>
      </div>
    ) },
  ];
  return (
    <>
      <Card><div className="p-2 sm:p-4">
        <DataTable label="Disputed commissions" columns={cols} rows={rows} rowKey={(r) => r.id} loading={loading} error={error} onRetry={onRetry} emptyTitle="No open disputes" emptyDescription="Disputes raised by partners appear here." />
      </div></Card>
      <AsyncConfirm open={!!target} onClose={() => setTarget(null)} danger={target ? !target.restore : false} confirmLabel={target?.restore ? 'Restore entry' : 'Reverse entry'}
        title={target?.restore ? 'Restore this entry?' : 'Reverse this entry?'}
        message={target ? (target.restore ? `The entry for ${partnerLabel(target.row.partner)} returns to its status before the dispute.` : `The ${inr(target.row.partner_share)} entry for ${partnerLabel(target.row.partner)} is marked reversed and will not be paid.`) : undefined}
        onConfirm={async () => { if (target) { await resolve.mutateAsync({ id: target.row.id, restore: target.restore }); toast.success(target.restore ? 'Entry restored.' : 'Entry reversed.'); } }} />
    </>
  );
}

function PayoutsView({ ledger, payouts, loading, error, onRetry, canPay }: { ledger: LedgerEntry[] | undefined; payouts: PayoutRow[] | undefined; loading: boolean; error: unknown; onRetry: () => void; canPay: boolean }) {
  const balances = useMemo(() => partnerBalances(ledger ?? [], payouts ?? []), [ledger, payouts]);
  const [payFor, setPayFor] = useState<PartnerBalance | null>(null);
  const [itemsFor, setItemsFor] = useState<PayoutRow | null>(null);

  const balCols: Column<PartnerBalance>[] = [
    { key: 'p', header: 'Partner', primary: true, cell: (r) => <span className="font-medium">{r.label}</span>, sortValue: (r) => r.label },
    { key: 'pe', header: 'Pending approval', align: 'right', hideOnMobile: true, cell: (r) => money(r.pendingApproval) },
    { key: 'pa', header: 'Payable', align: 'right', hideOnMobile: true, cell: (r) => money(r.payable) },
    { key: 'rv', header: 'Reversals to net off', align: 'right', hideOnMobile: true, cell: (r) => money(r.unsettledReversals) },
    { key: 'n', header: 'Outstanding balance', align: 'right', cell: (r) => <strong>{money(r.netPayable)}</strong>, sortValue: (r) => r.netPayable },
    { key: 'pd', header: 'Paid to date', align: 'right', hideOnMobile: true, cell: (r) => money(r.paidToDate) },
    { key: 'a', header: 'Action', cell: (r) => (canPay ? <Button size="sm" icon={<Landmark className="h-4 w-4" aria-hidden />} disabled={r.netPayable <= 0} onClick={() => setPayFor(r)}>Record payout</Button> : <span className="text-xs text-ink-muted">Super admin only</span>) },
  ];
  const histCols: Column<PayoutRow>[] = [
    { key: 'c', header: 'Payout', primary: true, cell: (r) => <span className="font-medium">{r.payout_code}</span>, sortValue: (r) => r.payout_code },
    { key: 'd', header: 'Paid on', cell: (r) => formatDate(r.paid_on), sortValue: (r) => r.paid_on },
    { key: 'p', header: 'Partner', cell: (r) => partnerLabel(r.partner) },
    { key: 'a', header: 'Amount', align: 'right', cell: (r) => money(r.amount), sortValue: (r) => r.amount },
    { key: 'o', header: 'Reversals netted', align: 'right', hideOnMobile: true, cell: (r) => money(r.offset_amount) },
    { key: 'u', header: 'UTR', hideOnMobile: true, cell: (r) => <span className="break-all">{r.utr}</span> },
    { key: 'i', header: 'Items', cell: (r) => <Button size="sm" variant="ghost" icon={<ListChecks className="h-4 w-4" aria-hidden />} onClick={() => setItemsFor(r)}>View items</Button> },
  ];
  return (
    <div className="space-y-6">
      {!canPay && <Notice>Only the business owner (super admin) can record payouts. You can see balances and payout history.</Notice>}
      <section aria-labelledby="bal-h">
        <h2 id="bal-h" className="mb-2 font-serif text-lg font-semibold">Partner balances</h2>
        <p className="mb-2 text-sm text-ink-muted">Outstanding balance is the payable amount less unsettled reversals, from the commission ledger. A payout is only ever recorded after the bank transfer; the database rejects amounts above what is payable.</p>
        <Card><div className="p-2 sm:p-4">
          <DataTable label="Partner balances" columns={balCols} rows={ledger ? balances : undefined} rowKey={(r) => r.partnerId} loading={loading} error={error} onRetry={onRetry} initialSort={{ key: 'n', dir: 'desc' }} emptyTitle="No partner balances" emptyDescription="Balances appear once commission entries exist." />
        </div></Card>
      </section>
      <section aria-labelledby="hist-h">
        <h2 id="hist-h" className="mb-2 font-serif text-lg font-semibold">Payout history</h2>
        <Card><div className="p-2 sm:p-4">
          <DataTable label="Payout history" columns={histCols} rows={payouts} rowKey={(r) => r.id} loading={loading} error={error} onRetry={onRetry} initialSort={{ key: 'd', dir: 'desc' }} emptyTitle="No payouts recorded" emptyDescription="Payouts you record will be listed here with their UTR." />
        </div></Card>
      </section>
      <PayoutDialog balance={payFor} onClose={() => setPayFor(null)} />
      <ItemsModal payout={itemsFor} onClose={() => setItemsFor(null)} />
    </div>
  );
}

const emptyPayout = (): PayoutForm => ({ amount: '', utr: '', paid_on: istDateKey(), notes: '' });

function PayoutDialog({ balance, onClose }: { balance: PartnerBalance | null; onClose: () => void }) {
  const create = useCreatePayout();
  const toast = useToast();
  const [f, setF] = useState<PayoutForm>(emptyPayout);
  const [errs, setErrs] = useState<ReturnType<typeof validatePayout>>({});
  const [confirming, setConfirming] = useState(false);
  const close = () => { setF(emptyPayout()); setErrs({}); setConfirming(false); onClose(); };
  const ready = () => { const e = validatePayout(f, istDateKey()); setErrs(e); return !Object.keys(e).length; };
  return (
    <>
      <Modal open={!!balance && !confirming} onClose={close} title="Record payout" size="md"
        description={balance ? `${balance.label}. Outstanding balance ${inr(balance.netPayable)}.` : undefined}
        footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button onClick={() => { if (ready()) setConfirming(true); }}>Review payout</Button></>}>
        <form className="space-y-3" noValidate onSubmit={(e) => { e.preventDefault(); if (ready()) setConfirming(true); }}>
          <Notice tone="warning">Record this only after the bank transfer has been made. The commission is marked paid when you confirm.</Notice>
          <TextField label="Amount transferred" required inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} error={errs.amount} data-autofocus />
          <TextField label="UTR / transaction reference" required value={f.utr} maxLength={40} onChange={(e) => setF({ ...f, utr: e.target.value })} error={errs.utr} hint="Exactly as shown on the bank statement. Each UTR can be used once." />
          <TextField label="Paid on" required type="date" max={istDateKey()} value={f.paid_on} onChange={(e) => setF({ ...f, paid_on: e.target.value })} error={errs.paid_on} />
          <TextareaField label="Notes (optional)" rows={2} maxLength={500} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
          <button type="submit" className="sr-only" tabIndex={-1} aria-hidden>Review</button>
        </form>
      </Modal>
      <AsyncConfirm open={!!balance && confirming} onClose={() => setConfirming(false)} confirmLabel="Confirm payout recorded" title="Confirm this payout"
        message={balance ? <>Record a payout of <strong>{inr(Number(f.amount.replace(/,/g, '')))}</strong> to {balance.label}, UTR <strong>{f.utr.trim()}</strong>, paid on {formatDate(f.paid_on)}. This cannot be edited or deleted afterwards.</> : undefined}
        onConfirm={async () => {
          if (!balance) return;
          await create.mutateAsync(payoutArgs(balance.partnerId, f));
          toast.success('Payout recorded.'); close();
        }} />
    </>
  );
}

function ItemsModal({ payout, onClose }: { payout: PayoutRow | null; onClose: () => void }) {
  const q = usePayoutItems(payout?.id ?? null);
  const cols: Column<NonNullable<typeof q.data>[number]>[] = [
    { key: 'c', header: 'Client', primary: true, cell: (r) => clientLabel(r.entry?.client ?? null) },
    { key: 'k', header: 'Type', cell: (r) => (r.entry ? kindLabel[r.entry.kind] : '—') },
    { key: 'a', header: 'Settled', align: 'right', cell: (r) => money(r.amount) },
  ];
  return (
    <Modal open={!!payout} onClose={onClose} title={payout ? `Payout ${payout.payout_code}` : 'Payout'} size="lg" description={payout ? `${partnerLabel(payout.partner)} · ${formatDateTime(payout.created_at)} · UTR ${payout.utr}` : undefined} footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <DataTable label="Payout items" columns={cols} rows={q.data} rowKey={(r) => String(r.id)} loading={q.isPending} error={q.error} onRetry={() => void q.refetch()} emptyTitle="No items" />
    </Modal>
  );
}

function AdjustDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const partners = usePartnerPicks();
  const clients = useClientPicks();
  const adjust = useAdjustCommission();
  const toast = useToast();
  const [f, setF] = useState({ partner: '', client: '', amount: '' });
  const [errs, setErrs] = useState<ReturnType<typeof validateAdjustment>>({});
  const forPartner = (clients.data ?? []).filter((c) => c.partner_id === f.partner);
  const amount = parseSigned(f.amount);
  return (
    <ReasonDialog open={open} onClose={() => { setF({ partner: '', client: '', amount: '' }); setErrs({}); onClose(); }} title="Adjust a partner's commission" confirmLabel="Post adjustment" minLength={5} label="Reason (recorded in the audit log)"
      description="A positive amount adds a pending entry; a negative amount reduces what the partner is owed. Entries cannot be edited later."
      onConfirm={async (reason) => {
        const e = validateAdjustment(f); setErrs(e);
        if (Object.keys(e).length || amount === null) throw new AppError('Choose the partner and enter a non-zero amount.', 'validation');
        await adjust.mutateAsync({ partner: f.partner, amount, reason, client: f.client || null });
        toast.success('Adjustment posted.');
      }}>
      <SelectField label="Partner" required value={f.partner} error={errs.partner} onChange={(e) => setF({ ...f, partner: e.target.value, client: '' })}>
        <option value="">{partners.isPending ? 'Loading partners…' : 'Choose a partner…'}</option>
        {(partners.data ?? []).map((p) => <option key={p.id} value={p.id}>{partnerLabel(p)}</option>)}
      </SelectField>
      <SelectField label="Client (optional)" value={f.client} disabled={!f.partner} onChange={(e) => setF({ ...f, client: e.target.value })}>
        <option value="">Not linked to a client</option>
        {forPartner.map((c) => <option key={c.id} value={c.id}>{clientLabel(c)}</option>)}
      </SelectField>
      <TextField label="Amount" required inputMode="decimal" value={f.amount} error={errs.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} hint="For example 500 to add, -500 to deduct" />
    </ReasonDialog>
  );
}

