import { describe, expect, it } from 'vitest';
import { alignTrend, allZero, auditCsvColumns, changedFields, eventLabel, filterSupport, humanize, redact, shortDay } from './logic2';
import { toCsv } from '@/lib/export';
import type { AuditRow } from './types';

describe('trend alignment', () => {
  const cur = [{ day: '2026-03-07', visitors: 4, sessions: 5, page_views: 9 }, { day: '2026-03-08', visitors: '6', sessions: 7, page_views: 12 }];
  it('formats days without timezone drift', () => { expect(shortDay('2026-03-07')).toBe('07 Mar'); expect(shortDay('x')).toBe('x'); });
  it('keeps previous null when not requested', () => {
    expect(alignTrend(cur, null, 'visitors').map((r) => r.previous)).toEqual([null, null]);
  });
  it('aligns by index and leaves gaps as null, never 0', () => {
    const prev = [{ day: '2026-03-05', visitors: 2, sessions: 2, page_views: 3 }];
    expect(alignTrend(cur, prev, 'visitors')).toEqual([{ label: '07 Mar', current: 4, previous: 2 }, { label: '08 Mar', current: 6, previous: null }]);
  });
  it('tolerates malformed input', () => { expect(alignTrend(null, undefined, 'sessions')).toEqual([]); expect(alignTrend({}, [], 'sessions')).toEqual([]); });
  it('detects all-zero', () => { expect(allZero([0, '0', null])).toBe(true); expect(allZero([0, 1])).toBe(false); });
});

describe('labels', () => {
  it('humanizes', () => { expect(humanize('google_search')).toBe('Google Search'); expect(humanize(null)).toBe('Unknown'); });
  it('names events, falling back to humanized text', () => { expect(eventLabel('whatsapp_click')).toBe('Clicked WhatsApp'); expect(eventLabel('new_thing')).toBe('New Thing'); });
});

describe('audit helpers', () => {
  it('lists only changed fields', () => {
    expect(changedFields({ a: 1, b: 2 }, { a: 1, b: 3, c: 4 })).toEqual([{ field: 'b', before: 2, after: 3 }, { field: 'c', before: undefined, after: 4 }]);
    expect(changedFields(null, { x: 1 })).toEqual([{ field: 'x', before: undefined, after: 1 }]);
  });
  it('redacts sensitive keys deeply', () => {
    expect(redact({ name: 'a', pan: 'ABCDE1234F', nested: [{ upi_id: 'x@y', ok: 1 }] })).toEqual({ name: 'a', pan: '[hidden]', nested: [{ upi_id: '[hidden]', ok: 1 }] });
  });
  it('exports CSV with a formula-injection guard and resolved names', () => {
    const row: AuditRow = { id: 1, occurred_at: '2026-01-01T00:00:00Z', actor_id: 'u1', actor_role: 'staff', action: 'UPDATE', table_name: 'clients', record_id: '=cmd', old_data: { a: 1 }, new_data: { a: 2 } };
    const csv = toCsv(auditCsvColumns({ u1: 'Asha' }), [row]);
    expect(csv.split('\r\n')[0]).toBe('Time (UTC),Actor,Actor id,Role,Action,Table,Record,Before,After');
    expect(csv).toContain('Asha');
    expect(csv).toContain("'=cmd");
    expect(csv).toContain('"{""a"":2}"');
  });
});

describe('support filter', () => {
  it('filters by status', () => {
    const rows = [{ status: 'open' }, { status: 'closed' }];
    expect(filterSupport(rows, 'open')).toHaveLength(1); expect(filterSupport(rows, 'all')).toHaveLength(2);
  });
});
