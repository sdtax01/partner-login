import { describe, expect, it } from 'vitest';
import { agreementPhase, groupAgreements, rateLabel } from './agreement';

describe('agreementPhase', () => {
  const today = '2026-11-29';
  it('is active on the first and last effective day, and when open-ended', () => {
    expect(agreementPhase({ effective_from: '2026-11-29', effective_to: null }, today)).toBe('active');
    expect(agreementPhase({ effective_from: '2026-01-01', effective_to: '2026-11-29' }, today)).toBe('active');
  });
  it('is upcoming before it starts and ended after it finishes', () => {
    expect(agreementPhase({ effective_from: '2026-11-30', effective_to: null }, today)).toBe('upcoming');
    expect(agreementPhase({ effective_from: '2026-01-01', effective_to: '2026-11-28' }, today)).toBe('ended');
  });
  it('groups a list', () => {
    const g = groupAgreements([{ effective_from: '2027-01-01', effective_to: null }, { effective_from: '2025-01-01', effective_to: '2025-12-31' }, { effective_from: '2026-04-01', effective_to: null }], today);
    expect([g.active.length, g.upcoming.length, g.ended.length]).toEqual([1, 1, 1]);
  });
});

describe('rateLabel', () => {
  it('shows the stored value only', () => {
    expect(rateLabel({ share_type: 'percent', partner_pct: 15, fixed_amount: null })).toBe('15% of eligible revenue');
    expect(rateLabel({ share_type: 'fixed', partner_pct: null, fixed_amount: 2500 })).toBe('₹2,500 fixed per eligible payment');
    expect(rateLabel({ share_type: 'percent', partner_pct: null, fixed_amount: null })).toBe('');
  });
});
