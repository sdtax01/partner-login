import { toNumber } from '@/lib/format';
import type { ExportColumn } from '@/lib/export';
import { COMMISSION_STATUS_LABEL } from '@/lib/constants';
import type { CommissionStatus } from '@/lib/types';
import type { ClientRef, DateSpan, LedgerEntry, PartnerRef, PaymentRow, ReportTab } from './types';

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

/** Parses a positive rupee amount with at most 2 decimals. Returns null when not valid. Zero is allowed only when allowZero. */
export function parseAmount(raw: string, allowZero = false): number | null {
  const t = raw.trim().replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n > 99_999_999_999) return null;
  if (n === 0 && !allowZero) return null;
  return n;
}
/** Signed variant for adjustments (negative reduces what the partner earns). */
export function parseSigned(raw: string): number | null {
  const t = raw.trim();
  const neg = t.startsWith('-');
  const n = parseAmount(neg ? t.slice(1) : t.replace(/^\+/, ''));
  return n === null ? null : neg ? -n : n;
}
const toCents = (v: unknown) => Math.round(toNumber(v) * 100);
/** Sums values the database returned, in integer paise to avoid float drift. This is aggregation for display only, never a commission calculation. */
export function sumMoney<T>(rows: readonly T[], pick: (r: T) => unknown): number {
  return rows.reduce((a, r) => a + toCents(pick(r)), 0) / 100;
}

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

// ---------------------------------------------------------------- invoice
export interface InvoiceForm { client_id: string; gross_fee: string; discount_amount: string; gst_amount: string; notes: string }
export function validateInvoice(f: InvoiceForm): FieldErrors<keyof InvoiceForm> {
  const e: FieldErrors<keyof InvoiceForm> = {};
  if (!f.client_id) e.client_id = 'Choose the client.';
  const gross = parseAmount(f.gross_fee, true);
  if (gross === null) e.gross_fee = 'Enter the fee as an amount with up to 2 decimals.';
  const disc = f.discount_amount.trim() ? parseAmount(f.discount_amount, true) : 0;
  if (disc === null) e.discount_amount = 'Enter a valid discount or leave it blank.';
  else if (gross !== null && disc > gross) e.discount_amount = 'The discount cannot exceed the fee.';
  if (f.gst_amount.trim() && parseAmount(f.gst_amount, true) === null) e.gst_amount = 'Enter a valid GST amount or leave it blank.';
  if (f.notes.length > 500) e.notes = 'Keep notes under 500 characters.';
  return e;
}
export function invoicePayload(f: InvoiceForm, serviceId: string | null): Record<string, unknown> {
  return {
    client_id: f.client_id, ...(serviceId ? { service_id: serviceId } : {}),
    gross_fee: parseAmount(f.gross_fee, true), discount_amount: f.discount_amount.trim() ? parseAmount(f.discount_amount, true) : 0,
    gst_amount: f.gst_amount.trim() ? parseAmount(f.gst_amount, true) : 0, notes: f.notes.trim() || null,
  };
}

// ---------------------------------------------------------------- payment
export interface PaymentForm { client_id: string; invoice_id: string; gross_amount: string; gst_amount: string; other_exclusions: string; payment_date: string; method: string; reference: string; notes: string }
export const PAYMENT_METHODS = ['Bank transfer / NEFT / IMPS', 'UPI', 'Cheque', 'Cash', 'Card', 'Other'] as const;
export function validatePayment(f: PaymentForm, today: string): FieldErrors<keyof PaymentForm> {
  const e: FieldErrors<keyof PaymentForm> = {};
  if (!f.client_id) e.client_id = 'Choose the client.';
  const gross = parseAmount(f.gross_amount);
  if (gross === null) e.gross_amount = 'Enter the amount received (more than 0, up to 2 decimals).';
  const gst = f.gst_amount.trim() ? parseAmount(f.gst_amount, true) : 0;
  const ex = f.other_exclusions.trim() ? parseAmount(f.other_exclusions, true) : 0;
  if (gst === null) e.gst_amount = 'Enter a valid GST amount or leave it blank.';
  if (ex === null) e.other_exclusions = 'Enter a valid amount or leave it blank.';
  if (gross !== null && gst !== null && ex !== null && gst + ex > gross) e.other_exclusions = 'GST plus exclusions cannot exceed the amount received.';
  if (!isDate(f.payment_date)) e.payment_date = 'Choose the payment date.';
  else if (f.payment_date > today) e.payment_date = 'The payment date cannot be in the future.';
  if (!f.method) e.method = 'Choose how it was paid.';
  if (f.reference.trim().length > 100) e.reference = 'Keep the reference under 100 characters.';
  return e;
}
/** gst/other_exclusions are sent only when the operator typed them, so the database defaults (e.g. pro-rata GST from the invoice) apply otherwise. */
export function paymentPayload(f: PaymentForm): Record<string, unknown> {
  return {
    client_id: f.client_id, ...(f.invoice_id ? { invoice_id: f.invoice_id } : {}), kind: 'payment', gross_amount: parseAmount(f.gross_amount),
    ...(f.gst_amount.trim() ? { gst_amount: parseAmount(f.gst_amount, true) } : {}),
    ...(f.other_exclusions.trim() ? { other_exclusions: parseAmount(f.other_exclusions, true) } : {}),
    payment_date: f.payment_date, method: f.method, reference: f.reference.trim() || null, notes: f.notes.trim() || null,
  };
}
export function refundPayload(orig: Pick<PaymentRow, 'id'>, f: { amount: string; date: string; reference: string; reason: string }): Record<string, unknown> {
  return { kind: 'refund', original_payment_id: orig.id, gross_amount: parseAmount(f.amount), payment_date: f.date, reference: f.reference.trim() || null, notes: f.reason.trim() };
}
export function validateRefund(f: { amount: string; date: string }, orig: Pick<PaymentRow, 'gross_amount'>, today: string): FieldErrors<'amount' | 'date'> {
  const e: FieldErrors<'amount' | 'date'> = {};
  const a = parseAmount(f.amount);
  if (a === null) e.amount = 'Enter the refund amount.';
  else if (a > toNumber(orig.gross_amount)) e.amount = 'A refund cannot exceed the original payment.';
  if (!isDate(f.date) || f.date > today) e.date = 'Choose a valid refund date (not in the future).';
  return e;
}

// ---------------------------------------------------------------- payouts / adjustments
export interface PayoutForm { amount: string; utr: string; paid_on: string; notes: string }
export function validatePayout(f: PayoutForm, today: string): FieldErrors<keyof PayoutForm> {
  const e: FieldErrors<keyof PayoutForm> = {};
  if (parseAmount(f.amount) === null) e.amount = 'Enter the amount actually transferred (more than 0).';
  const utr = f.utr.trim();
  if (!utr) e.utr = 'The bank transaction reference (UTR) is required.';
  else if (utr.length < 6 || utr.length > 40 || !/^[A-Za-z0-9\-/]+$/.test(utr)) e.utr = 'Enter the UTR / reference exactly as on the bank statement (6-40 letters, digits, - or /).';
  if (!isDate(f.paid_on)) e.paid_on = 'Choose the date the money was paid.';
  else if (f.paid_on > today) e.paid_on = 'The paid-on date cannot be in the future.';
  return e;
}
export const payoutArgs = (partner: string, f: PayoutForm) => ({ p_partner: partner, p_amount: parseAmount(f.amount), p_utr: f.utr.trim(), p_paid_on: f.paid_on, p_notes: f.notes.trim() || null });

export function validateAdjustment(f: { partner: string; amount: string }): FieldErrors<'partner' | 'amount'> {
  const e: FieldErrors<'partner' | 'amount'> = {};
  if (!f.partner) e.partner = 'Choose the partner.';
  const n = parseSigned(f.amount);
  if (n === null || n === 0) e.amount = 'Enter a non-zero amount. Use a minus sign to reduce what the partner earns.';
  return e;
}

// ---------------------------------------------------------------- ledger views (sums of database values, never a commission calculation)
export interface PartnerBalance { partnerId: string; label: string; pendingApproval: number; payable: number; unsettledReversals: number; netPayable: number; disputed: number; paidToDate: number }
const PAYABLE: CommissionStatus[] = ['payable', 'partially_paid'];
export const partnerLabel = (p: PartnerRef) => (p ? `${p.profile?.full_name ?? 'Partner'} (${p.partner_code})` : 'Unknown partner');
export const clientLabel = (c: ClientRef) => (c ? c.business_name ? `${c.contact_person} · ${c.business_name}` : c.contact_person : '—');

export function partnerBalances(entries: readonly LedgerEntry[], paid: ReadonlyArray<{ partner_id: string; amount: number }>): PartnerBalance[] {
  const m = new Map<string, LedgerEntry[]>();
  for (const e of entries) m.set(e.partner_id, [...(m.get(e.partner_id) ?? []), e]);
  return [...m.entries()].map(([partnerId, rows]) => {
    const payable = sumMoney(rows.filter((r) => PAYABLE.includes(r.status) && toNumber(r.partner_share) > 0), (r) => toNumber(r.partner_share) - toNumber(r.paid_amount));
    const unsettledReversals = sumMoney(rows.filter((r) => r.status === 'reversed' && toNumber(r.partner_share) < 0), (r) => toNumber(r.partner_share) - toNumber(r.paid_amount));
    return {
      partnerId, label: partnerLabel(rows[0]!.partner),
      pendingApproval: sumMoney(rows.filter((r) => r.status === 'pending_verification'), (r) => r.partner_share),
      payable, unsettledReversals, netPayable: Math.round((payable + unsettledReversals) * 100) / 100,
      disputed: sumMoney(rows.filter((r) => r.status === 'disputed'), (r) => r.partner_share),
      paidToDate: sumMoney(paid.filter((p) => p.partner_id === partnerId), (p) => p.amount),
    };
  }).sort((a, b) => b.netPayable - a.netPayable || a.label.localeCompare(b.label));
}

export type EntryFilter = 'all' | CommissionStatus;
export const ENTRY_FILTERS: EntryFilter[] = ['all', 'pending_verification', 'approved', 'payable', 'partially_paid', 'paid', 'disputed', 'reversed'];
export const entryFilterLabel = (f: EntryFilter) => (f === 'all' ? 'All statuses' : COMMISSION_STATUS_LABEL[f]);
export function filterEntries(rows: readonly LedgerEntry[], status: EntryFilter, text: string): LedgerEntry[] {
  const t = text.trim().toLowerCase();
  return rows.filter((r) => (status === 'all' || r.status === status)
    && (!t || [r.partner?.profile?.full_name, r.partner?.partner_code, r.client?.contact_person, r.client?.business_name].some((v) => v?.toLowerCase().includes(t))));
}
/** Mirrors the server's approve rule only to decide which rows offer a checkbox; the server re-checks. */
export const isApprovable = (e: Pick<LedgerEntry, 'status' | 'partner_share'>) => e.status === 'pending_verification' && toNumber(e.partner_share) > 0;

// ---------------------------------------------------------------- reports
export function defaultSpan(todayIst: string): DateSpan { return { from: `${todayIst.slice(0, 8)}01`, to: todayIst }; }
export function reportFilename(tab: string, span: DateSpan, ext: string) { return `${tab}_${span.from}_to_${span.to}.${ext}`; }

type R = Record<string, unknown>;
const g = (r: R, k: string) => r[k] as string | number | null | undefined;
const nested = (r: R, k: string, f: string) => ((r[k] as R | null)?.[f] as string | null | undefined) ?? null;
const pname = (r: R) => { const p = r.partner as { partner_code?: string; profile?: { full_name?: string } | null } | null; return p ? `${p.profile?.full_name ?? ''} (${p.partner_code ?? ''})`.trim() : null; };

export const REPORT_COLUMNS: Record<'partners' | 'clients' | 'collections' | 'commissions' | 'payouts', ExportColumn<R>[]> = {
  partners: [
    { header: 'Partner code', value: (r) => g(r, 'partner_code') }, { header: 'Name', value: (r) => (r.profile as { full_name?: string } | null)?.full_name ?? null },
    { header: 'Email', value: (r) => (r.profile as { email?: string } | null)?.email ?? null }, { header: 'City', value: (r) => g(r, 'city') },
    { header: 'Status', value: (r) => g(r, 'status') }, { header: 'Joined', value: (r) => String(g(r, 'joined_at') ?? '').slice(0, 10) || null, kind: 'date' },
  ],
  clients: [
    { header: 'Client', value: (r) => g(r, 'contact_person') }, { header: 'Business', value: (r) => g(r, 'business_name') },
    { header: 'Partner', value: pname }, { header: 'Service', value: (r) => nested(r, 'service', 'name') },
    { header: 'Status', value: (r) => g(r, 'status') }, { header: 'City', value: (r) => g(r, 'city') },
    { header: 'Created', value: (r) => String(g(r, 'created_at') ?? '').slice(0, 10) || null, kind: 'date' },
  ],
  collections: [
    { header: 'Date', value: (r) => g(r, 'payment_date'), kind: 'date' }, { header: 'Client', value: (r) => nested(r, 'client', 'contact_person') },
    { header: 'Invoice', value: (r) => nested(r, 'invoice', 'invoice_no') }, { header: 'Type', value: (r) => g(r, 'kind') },
    { header: 'Gross', value: (r) => g(r, 'gross_amount'), kind: 'currency' }, { header: 'GST', value: (r) => g(r, 'gst_amount'), kind: 'currency' },
    { header: 'Exclusions', value: (r) => g(r, 'other_exclusions'), kind: 'currency' }, { header: 'Eligible', value: (r) => g(r, 'eligible_amount'), kind: 'currency' },
    { header: 'Method', value: (r) => g(r, 'method') }, { header: 'Reference', value: (r) => g(r, 'reference') }, { header: 'Status', value: (r) => g(r, 'status') },
  ],
  commissions: [
    { header: 'Created', value: (r) => String(g(r, 'created_at') ?? '').slice(0, 10) || null, kind: 'date' }, { header: 'Partner', value: pname },
    { header: 'Client', value: (r) => nested(r, 'client', 'contact_person') }, { header: 'Type', value: (r) => g(r, 'kind') },
    { header: 'Eligible', value: (r) => g(r, 'eligible_amount'), kind: 'currency' }, { header: 'Company share', value: (r) => g(r, 'company_share'), kind: 'currency' },
    { header: 'Partner share', value: (r) => g(r, 'partner_share'), kind: 'currency' }, { header: 'Paid', value: (r) => g(r, 'paid_amount'), kind: 'currency' },
    { header: 'Status', value: (r) => COMMISSION_STATUS_LABEL[g(r, 'status') as CommissionStatus] ?? String(g(r, 'status') ?? '') },
  ],
  payouts: [
    { header: 'Payout', value: (r) => g(r, 'payout_code') }, { header: 'Paid on', value: (r) => g(r, 'paid_on'), kind: 'date' }, { header: 'Partner', value: pname },
    { header: 'Amount', value: (r) => g(r, 'amount'), kind: 'currency' }, { header: 'Reversals netted', value: (r) => g(r, 'offset_amount'), kind: 'currency' },
    { header: 'UTR', value: (r) => g(r, 'utr') }, { header: 'Method', value: (r) => g(r, 'method') },
  ],
};
/** Which currency column is totalled under a report (sum of the listed database values). */
export const REPORT_TOTALS: Partial<Record<ReportTab, Array<{ label: string; header: string }>>> = {
  collections: [{ label: 'Verified gross (net of refunds)', header: 'Gross' }, { label: 'GST', header: 'GST' }, { label: 'Eligible', header: 'Eligible' }],
  commissions: [{ label: 'Partner share', header: 'Partner share' }, { label: 'Paid', header: 'Paid' }],
  payouts: [{ label: 'Paid out', header: 'Amount' }],
};
/** Collections totals count verified rows only, with refunds as negatives; other tabs total exactly the listed rows. */
export function reportTotals(tab: ReportTab, rows: readonly R[]): Array<{ label: string; value: number }> {
  const list = tab === 'collections' ? rows.filter((r) => r.status === 'verified') : rows;
  return (REPORT_TOTALS[tab] ?? []).map((t) => {
    const col = REPORT_COLUMNS[tab as keyof typeof REPORT_COLUMNS].find((c) => c.header === t.header)!;
    return { label: t.label, value: sumMoney(list, (r) => (tab === 'collections' && r.kind === 'refund' ? -toNumber(col.value(r)) : col.value(r))) };
  });
}

export const REPORT_TABS: ReadonlyArray<{ id: ReportTab; label: string }> = [
  { id: 'partners', label: 'Partners' }, { id: 'clients', label: 'Clients' }, { id: 'collections', label: 'Collections' },
  { id: 'commissions', label: 'Commissions' }, { id: 'payouts', label: 'Payouts' },
];
/** Mirrors the RLS read rules (0008): finance tables are unreadable without the matching module, so those tabs are hidden rather than shown empty. */
export function reportTabAllowed(tab: ReportTab, can: (m: 'collections' | 'commissions') => boolean): boolean {
  if (tab === 'partners' || tab === 'clients') return true;
  if (tab === 'payouts') return can('commissions');
  return can('collections') || can('commissions');
}
export function validateSpan(span: DateSpan, today: string): string | null {
  if (!isDate(span.from) || !isDate(span.to)) return 'Choose both a start and an end date.';
  if (span.from > span.to) return 'The start date must be on or before the end date.';
  if (span.to > today) return 'The end date cannot be in the future.';
  return null;
}
