import { describe, expect, it } from 'vitest';
import { statementPresets } from './statementRange';

const get = (today: string, id: string) => statementPresets(today).find((p) => p.id === id)!.range;

describe('statementPresets', () => {
  it('builds this month, last month and the Indian FY for a mid-year date', () => {
    expect(get('2026-11-29', 'month')).toEqual({ from: '2026-11-01', to: '2026-11-29' });
    expect(get('2026-11-29', 'last-month')).toEqual({ from: '2026-10-01', to: '2026-10-31' });
    expect(get('2026-11-29', 'fy')).toEqual({ from: '2026-04-01', to: '2026-11-29' });
    expect(get('2026-11-29', 'last-fy')).toEqual({ from: '2025-04-01', to: '2026-03-31' });
  });
  it('handles January (previous month is December, FY started the previous April)', () => {
    expect(get('2027-01-10', 'last-month')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(get('2027-01-10', 'fy')).toEqual({ from: '2026-04-01', to: '2027-01-10' });
  });
  it('handles leap-year February and the FY boundary in March/April', () => {
    expect(get('2028-03-05', 'last-month')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(get('2028-03-05', 'fy').from).toBe('2027-04-01');
    expect(get('2028-04-01', 'fy').from).toBe('2028-04-01');
  });
  it('labels the financial years', () => expect(statementPresets('2026-11-29').map((p) => p.label)).toContain('FY 2026-27 so far'));
});
