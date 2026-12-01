import { describe, expect, it } from 'vitest';
import { defaultSpan, entryFilterLabel, filterEntries, isApprovable, parseAmount, parseSigned, partnerBalances, paymentPayload, payoutArgs, REPORT_COLUMNS, reportFilename, reportTotals, sumMoney, validateAdjustment, validateInvoice, validatePayment, validatePayout, validateRefund, reportTabAllowed, validateSpan } from './logic';
import { toCsv } from '@/lib/export';
import type { LedgerEntry } from './types';

const entry = (o: Partial<LedgerEntry>): LedgerEntry => ({
  id: 'e', kind: 'commission', payment_id: 'p', original_entry_id: null, partner_id: 'p1', client_id: null, service_id: null, agreement_id: null, share_type: 'percent', pct_snapshot: 30,
  eligible_amount: 1000, company_share: 700, partner_share: 300, paid_amount: 0, status: 'payable', payable_from: null, dispute_reason: null, reason: null, created_at: '2026-11-01T00:00:00Z',
  partner: { id: 'p1', partner_code: 'SDT-1', profile: { full_name: 'Asha' } }, client: null, ...o,
});

describe('amount parsing', () => {
  it('accepts rupees with up to 2 decimals and commas', () => { expect(parseAmount('1,25,000.50')).toBe(125000.5); expect(parseAmount('10')).toBe(10); });
  it('rejects zero, negatives, 3 decimals, junk', () => { for (const v of ['0', '-5', '1.234', 'abc', '', '1e5']) expect(parseAmount(v)).toBeNull(); expect(parseAmount('0', true)).toBe(0); });
  it('parses signed values', () => { expect(parseSigned('-250')).toBe(-250); expect(parseSigned('+250.5')).toBe(250.5); expect(parseSigned('0')).toBeNull(); });
  it('sums in paise without float drift', () => { expect(sumMoney([0.1, 0.2], (n) => n)).toBe(0.3); });
});

describe('forms', () => {
  it('invoice: discount cannot exceed fee', () => {
    expect(validateInvoice({ client_id: 'c', gross_fee: '1000', discount_amount: '1500', gst_amount: '', notes: '' }).discount_amount).toBeTruthy();
    expect(validateInvoice({ client_id: 'c', gross_fee: '1000', discount_amount: '', gst_amount: '180', notes: '' })).toEqual({});
  });
  const pay = { client_id: 'c', invoice_id: '', gross_amount: '1180', gst_amount: '', other_exclusions: '', payment_date: '2026-11-10', method: 'UPI', reference: 'R1', notes: '' };
  it('payment: GST + exclusions must fit inside the amount; no future date', () => {
    expect(validatePayment({ ...pay, gst_amount: '1000', other_exclusions: '200' }, '2026-11-30').other_exclusions).toBeTruthy();
    expect(validatePayment({ ...pay, payment_date: '2026-12-05' }, '2026-11-30').payment_date).toBeTruthy();
    expect(validatePayment(pay, '2026-11-30')).toEqual({});
  });
  it('payment payload never computes eligible amounts and omits untyped GST so the DB default applies', () => {
    const p = paymentPayload({ ...pay, invoice_id: 'i1' });
    expect(p).not.toHaveProperty('eligible_amount'); expect(p).not.toHaveProperty('gst_amount'); expect(p.invoice_id).toBe('i1'); expect(p.gross_amount).toBe(1180);
  });
  it('refund cannot exceed the original', () => { expect(validateRefund({ amount: '2000', date: '2026-11-10' }, { gross_amount: 1000 }, '2026-11-30').amount).toBeTruthy(); });
  it('payout: UTR required', () => {
    const f = { amount: '500', utr: ' ', paid_on: '2026-11-10', notes: '' };
    expect(validatePayout(f, '2026-11-30').utr).toBeTruthy();
    expect(validatePayout({ ...f, utr: 'HDFC1234567' }, '2026-11-30')).toEqual({});
    expect(payoutArgs('p1', { ...f, utr: ' HDFC1234567 ' })).toEqual({ p_partner: 'p1', p_amount: 500, p_utr: 'HDFC1234567', p_paid_on: '2026-11-10', p_notes: null });
  });
  it('adjustment needs a partner and a non-zero amount', () => { expect(validateAdjustment({ partner: '', amount: '0' })).toEqual({ partner: expect.any(String), amount: expect.any(String) }); });
});

describe('ledger views', () => {
  const rows = [
    entry({ id: '1', partner_share: 300, paid_amount: 100, status: 'partially_paid' }),
    entry({ id: '2', partner_share: 200, status: 'payable' }),
    entry({ id: '3', partner_share: 50, status: 'pending_verification' }),
    entry({ id: '4', kind: 'reversal', partner_share: -80, paid_amount: 0, status: 'reversed' }),
    entry({ id: '5', partner_share: 40, status: 'disputed' }),
  ];
  it('derives balances from database values only', () => {
    const [b] = partnerBalances(rows, [{ partner_id: 'p1', amount: 100 }]);
    expect(b).toMatchObject({ payable: 400, unsettledReversals: -80, netPayable: 320, pendingApproval: 50, disputed: 40, paidToDate: 100 });
  });
  it('filters by status and text', () => {
    expect(filterEntries(rows, 'payable', '')).toHaveLength(1);
    expect(filterEntries(rows, 'all', 'asha')).toHaveLength(5);
    expect(filterEntries(rows, 'all', 'zzz')).toHaveLength(0);
    expect(entryFilterLabel('all')).toBe('All statuses');
  });
  it('only positive pending entries are approvable', () => {
    expect(isApprovable(rows[2]!)).toBe(true); expect(isApprovable(rows[0]!)).toBe(false); expect(isApprovable({ status: 'pending_verification', partner_share: -5 })).toBe(false);
  });
});

describe('reports', () => {
  const rows = [
    { payment_date: '2026-11-02', kind: 'payment', status: 'verified', gross_amount: 1180, gst_amount: 180, other_exclusions: 0, eligible_amount: 1000, client: { contact_person: '=cmd' } },
    { payment_date: '2026-11-03', kind: 'refund', status: 'verified', gross_amount: 118, gst_amount: 18, other_exclusions: 0, eligible_amount: 100 },
    { payment_date: '2026-11-04', kind: 'payment', status: 'pending_verification', gross_amount: 500, gst_amount: 0, other_exclusions: 0, eligible_amount: 500 },
  ];
  it('collection totals count verified rows only, refunds negative', () => {
    expect(reportTotals('collections', rows)).toEqual([{ label: 'Verified gross (net of refunds)', value: 1062 }, { label: 'GST', value: 162 }, { label: 'Eligible', value: 900 }]);
  });
  it('exports CSV with injection guard', () => {
    const csv = toCsv(REPORT_COLUMNS.collections, rows).split('\r\n');
    expect(csv[0].startsWith('Date,Client,Invoice')).toBe(true);
    expect(csv[1]).toContain("'=cmd");
  });
  it('default span is month-to-date and filenames carry the range', () => {
    const s = defaultSpan('2026-11-30'); expect(s).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(reportFilename('payouts', s, 'csv')).toBe('payouts_2026-11-01_to_2026-11-30.csv');
  });
});

describe('report access and range', () => {
  const only = (m: string) => (x: 'collections' | 'commissions') => x === m;
  it('hides finance tabs the RLS would silently empty', () => {
    expect(reportTabAllowed('partners', () => false)).toBe(true);
    expect(reportTabAllowed('payouts', only('collections'))).toBe(false);
    expect(reportTabAllowed('payouts', only('commissions'))).toBe(true);
    expect(reportTabAllowed('collections', only('commissions'))).toBe(true);
    expect(reportTabAllowed('commissions', () => false)).toBe(false);
  });
  it('validates the date range', () => {
    expect(validateSpan({ from: '2026-11-01', to: '2026-11-30' }, '2026-11-30')).toBeNull();
    expect(validateSpan({ from: '2026-12-01', to: '2026-11-30' }, '2026-11-30')).toBeTruthy();
    expect(validateSpan({ from: '', to: '2026-11-30' }, '2026-11-30')).toBeTruthy();
    expect(validateSpan({ from: '2026-11-01', to: '2026-12-02' }, '2026-12-01')).toBeTruthy();
  });
});
