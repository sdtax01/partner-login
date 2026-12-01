import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatInr, formatMobile, formatMonth, initials, isoToIstInput, istDateKey, istInputToIso, isValidIndianMobile, normMobile } from './format';

describe('formatInr', () => {
  it('uses Indian digit grouping', () => {
    expect(formatInr(1234567)).toBe('₹12,34,567');
    expect(formatInr(100000)).toBe('₹1,00,000');
  });
  it('shows paise only when present', () => {
    expect(formatInr(1500)).toBe('₹1,500');
    expect(formatInr(1500.5)).toBe('₹1,500.50');
    expect(formatInr(1500, { fractionDigits: 2 })).toBe('₹1,500.00');
  });
  it('handles negatives, numeric strings, null and custom symbol', () => {
    expect(formatInr(-2500)).toBe('-₹2,500');
    expect(formatInr('1234.5')).toBe('₹1,234.50');
    expect(formatInr(null)).toBe('—');
    expect(formatInr(10, { symbol: 'Rs.' })).toBe('Rs.10');
  });
  it('compacts to lakh and crore', () => {
    expect(formatInr(250000, { compact: true })).toBe('₹2.5 L');
    expect(formatInr(25000000, { compact: true })).toBe('₹2.5 Cr');
    expect(formatInr(9999, { compact: true })).toBe('₹9,999');
  });
});

describe('IST dates', () => {
  it('formats instants in Asia/Kolkata regardless of the machine zone', () => {
    // 2026-11-28T20:00:00Z is 29 Nov 01:30 IST
    expect(formatDate('2026-11-28T20:00:00Z')).toBe('29 Nov 2026');
    expect(formatDateTime('2026-11-28T20:00:00Z')).toMatch(/29 Nov 2026.*1:30\s?am/i);
    expect(istDateKey('2026-11-28T20:00:00Z')).toBe('2026-11-29');
  });
  it('does not shift plain calendar dates', () => {
    expect(formatDate('2026-03-01')).toBe('01 Mar 2026');
  });
  it('round-trips datetime-local values as IST', () => {
    const iso = istInputToIso('2026-12-01T09:30');
    expect(iso).toBe('2026-12-01T04:00:00.000Z');
    expect(isoToIstInput(iso)).toBe('2026-12-01T09:30');
  });
  it('formats months and tolerates bad input', () => {
    expect(formatMonth('2026-03')).toBe('Mar 2026');
    expect(formatDate('garbage')).toBe('—');
    expect(formatDate(null)).toBe('—');
  });
});

describe('mobile helpers', () => {
  it('normalises to the last 10 digits', () => {
    expect(normMobile('+91 98765-43210')).toBe('9876543210');
    expect(normMobile('12345')).toBeNull();
  });
  it('validates Indian mobiles (start 6-9)', () => {
    expect(isValidIndianMobile('9876543210')).toBe(true);
    expect(isValidIndianMobile('5876543210')).toBe(false);
    expect(isValidIndianMobile('98765')).toBe(false);
  });
  it('formats and builds initials', () => {
    expect(formatMobile('9876543210')).toBe('+91 98765 43210');
    expect(initials('Ravi Kumar Patil')).toBe('RP');
    expect(initials('')).toBe('?');
  });
});
