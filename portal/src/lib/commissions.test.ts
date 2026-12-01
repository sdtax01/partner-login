import { describe, expect, it } from 'vitest';
import { basisLabel, canDispute, filterCommissions, sumAmounts, totalsFor } from './commissions';
import type { CommissionEntry, CommissionStatus } from './types';

const e = (o: Partial<CommissionEntry>) => ({ id: 'x', kind: 'commission', status: 'approved', eligible_amount: 0, partner_share: 0, paid_amount: 0, service_id: null, client: null, service: null, share_type: null, pct_snapshot: null, ...o }) as CommissionEntry;

describe('canDispute (mirrors dispute_commission)', () => {
  it('blocks paid / disputed / reversed and allows every other DB status', () => {
    const all: CommissionStatus[] = ['not_yet_eligible', 'pending_verification', 'approved', 'payable', 'partially_paid', 'paid', 'reversed', 'disputed'];
    expect(all.filter((s) => !canDispute({ status: s }))).toEqual(['paid', 'reversed', 'disputed']);
  });
});

describe('sumAmounts', () => {
  it('adds in paise so 0.1 + 0.2 style float errors never appear', () => {
    expect(sumAmounts([0.1, 0.2])).toBe(0.3);
    expect(sumAmounts(['1000.10', 2000.2, null, undefined])).toBe(3000.3);
    expect(sumAmounts([])).toBe(0);
  });
  it('keeps reversals negative', () => expect(sumAmounts([500, -120.5])).toBe(379.5));
});

describe('totalsFor / filterCommissions', () => {
  const list = [
    e({ id: '1', status: 'paid', eligible_amount: 10000, partner_share: 2000, paid_amount: 2000, service_id: 's1', client: { contact_person: 'Asha Patil', business_name: 'Patil Traders' } }),
    e({ id: '2', status: 'approved', eligible_amount: 5000, partner_share: 1000, service_id: 's2', service: { name: 'GST Filing' } }),
    e({ id: '3', status: 'disputed', kind: 'reversal', eligible_amount: -500, partner_share: -100 }),
  ];
  it('totals exactly the rows given', () => expect(totalsFor(list)).toEqual({ eligible: 14500, share: 2900, paid: 2000 }));
  it('filters by status, service and free text (client, business, service, status label)', () => {
    expect(filterCommissions(list, { status: 'paid', service: '', q: '' }).map((x) => x.id)).toEqual(['1']);
    expect(filterCommissions(list, { status: '', service: 's2', q: '' }).map((x) => x.id)).toEqual(['2']);
    expect(filterCommissions(list, { status: '', service: '', q: 'patil' }).map((x) => x.id)).toEqual(['1']);
    expect(filterCommissions(list, { status: '', service: '', q: 'gst' }).map((x) => x.id)).toEqual(['2']);
    expect(filterCommissions(list, { status: '', service: '', q: 'disputed' }).map((x) => x.id)).toEqual(['3']);
  });
});

describe('basisLabel', () => {
  it('shows the stored snapshot, never a recomputed rate', () => {
    expect(basisLabel({ share_type: 'percent', pct_snapshot: 12.5 })).toBe('12.5%');
    expect(basisLabel({ share_type: 'percent', pct_snapshot: null })).toBe('');
    expect(basisLabel({ share_type: 'fixed', pct_snapshot: null })).toBe('Fixed');
    expect(basisLabel({ share_type: null, pct_snapshot: null })).toBe('');
  });
});
