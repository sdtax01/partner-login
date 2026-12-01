import { describe, expect, it } from 'vitest';
import { buildStatementSheets, statementFilename, toCsv, toDisplayRows } from './export';
import type { CommissionStatementData } from './types';

const stmt: CommissionStatementData = {
  partner_id: 'p1', from: '2026-11-01', to: '2026-11-30', generated_at: '2026-12-01T00:00:00Z',
  entries: [
    { id: 'e1', date: '2026-11-05', kind: 'commission', client: 'Asha, Traders', service: 'GST Registration', invoice_no: 'INV-2026-00001', eligible_amount: 10000, pct_snapshot: 35, share_type: 'percent', partner_share: 3500, paid_amount: 0, status: 'pending_verification' },
    { id: 'e2', date: '2026-11-09', kind: 'reversal', client: '=HYPERLINK("x")', service: null, invoice_no: null, eligible_amount: -1000, pct_snapshot: 35, share_type: 'percent', partner_share: -350, paid_amount: 0, status: 'reversed' },
  ],
  payouts: [{ payout_code: 'PAY-2026-00001', amount: 3000, offset_amount: 350, utr: 'UTR123', paid_on: '2026-11-20' }],
  totals: { eligible: 9000, partner_share: 3150, paid: 0 },
};

describe('statement export rows', () => {
  const sheets = buildStatementSheets(stmt);
  it('uses exactly the rows returned by the database', () => {
    expect(sheets.entries.rows).toBe(stmt.entries);
    expect(sheets.payouts.rows).toBe(stmt.payouts);
  });
  it('takes totals from the server, never recomputed', () => {
    expect(sheets.totals).toEqual([
      { label: 'Eligible revenue', value: 9000 }, { label: 'Partner share', value: 3150 }, { label: 'Paid', value: 0 },
    ]);
  });
  it('builds CSV with header, quoting and formula-injection guard', () => {
    const csv = toCsv(sheets.entries.columns, sheets.entries.rows).split('\r\n');
    expect(csv[0]).toBe('Date,Client,Service,Invoice,Type,Eligible amount,Share basis,Partner share,Paid,Status');
    expect(csv).toHaveLength(3);
    expect(csv[1]).toContain('"Asha, Traders"');
    expect(csv[1]).toContain(',35%,3500,');
    expect(csv[2]).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv[2]).toContain(',-1000,'); // negative numbers are not mangled
    expect(csv[2]).toContain('Reversed / Adjusted');
  });
  it('renders PDF display rows with Rs. (Helvetica has no rupee glyph)', () => {
    const rows = toDisplayRows(sheets.payouts.columns, sheets.payouts.rows, 'Rs.');
    expect(rows[0]).toEqual(['PAY-2026-00001', '2026-11-20', 'UTR123', 'Rs.3,000.00', 'Rs.350.00']);
  });
  it('names files by range', () => {
    expect(statementFilename(stmt, 'xlsx')).toBe('commission-statement_2026-11-01_to_2026-11-30.xlsx');
  });
});
