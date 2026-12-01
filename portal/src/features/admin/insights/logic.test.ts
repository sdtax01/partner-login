import { describe, expect, it } from 'vitest';
import {
  auditBounds, biHasData, canRetry, countStatuses, describeChange, describeComparison, describeInterval, formatDuration, funnelHasData, funnelRows, hasNoTraffic, maskRecipient,
  pctChange, presetRange, previousBounds, rangeDays, ratioPct, readInsights, retryBlockedReason, runResultError, settingSpec, settingToInput, toBounds, validateAnnouncement,
  validateAuditFilters, validateDayRange, validateInterval, validateReply, validateSetting, outboxCounts, waCounts, WA_STATUS_LABEL,
} from './logic';

describe('date ranges', () => {
  it('builds an inclusive IST range with an exclusive end instant', () => {
    const b = toBounds({ from: '2026-11-01', to: '2026-11-30' }, '2026-11-30')!;
    expect(b.from).toBe('2026-10-31T18:30:00.000Z');
    expect(b.to).toBe('2026-11-30T18:30:00.000Z');
    expect(rangeDays({ from: '2026-11-01', to: '2026-11-30' })).toBe(30);
  });
  it('previous period has identical length and ends where the current one starts', () => {
    const b = toBounds({ from: '2026-11-01', to: '2026-11-10' }, '2026-11-30')!;
    const p = previousBounds(b);
    expect(p.to).toBe(b.from);
    expect(new Date(p.to).getTime() - new Date(p.from).getTime()).toBe(new Date(b.to).getTime() - new Date(b.from).getTime());
  });
  it('validates', () => {
    expect(validateDayRange({ from: '', to: '2026-11-01' })).toMatch(/both/);
    expect(validateDayRange({ from: '2026-11-05', to: '2026-11-01' }, '2026-11-30')).toMatch(/on or before/);
    expect(validateDayRange({ from: '2026-11-01', to: '2026-12-01' }, '2026-11-30')).toMatch(/future/);
    expect(validateDayRange({ from: '2024-01-01', to: '2026-11-01' }, '2026-11-30')).toMatch(/at most/);
    expect(toBounds({ from: '2026-11-05', to: '2026-11-01' })).toBeNull();
  });
  it('presets end today and span the requested days', () => {
    const r = presetRange(7, new Date('2026-11-30T05:00:00Z'));
    expect(r).toEqual({ from: '2026-11-24', to: '2026-11-30' });
  });
});

describe('numbers', () => {
  it('pctChange is null without a baseline', () => {
    expect(pctChange(5, 0)).toBeNull();
    expect(pctChange(5, null)).toBeNull();
    expect(pctChange(150, 100)).toBe(50);
    expect(pctChange(50, 100)).toBe(-50);
  });
  it('describeChange never invents a percentage', () => {
    expect(describeChange(3, 0)).toBe('Previous period had none');
    expect(describeChange(0, 0)).toMatch(/Same/);
    expect(describeChange(12, 10)).toBe('Up 20% vs previous (10)');
    expect(describeChange(8, 10)).toBe('Down 20% vs previous (10)');
    expect(describeChange(1, undefined)).toMatch(/No previous/);
  });
  it('ratio and duration', () => {
    expect(ratioPct(1, 0)).toBeNull();
    expect(ratioPct(1, 3)).toBe(33.3);
    expect(formatDuration(59)).toBe('59s');
    expect(formatDuration(125)).toBe('2m 5s');
    expect(formatDuration(3700)).toBe('1h 1m');
  });
});

describe('analytics data states', () => {
  it('detects no traffic only when proven', () => {
    expect(hasNoTraffic({ sessions: 0, page_views: 0 })).toBe(true);
    expect(hasNoTraffic({ sessions: 2, page_views: 0 })).toBe(false);
    expect(hasNoTraffic(undefined)).toBe(false);
  });
  it('funnel conversions use returned counts and null for zero denominators', () => {
    const rows = funnelRows([{ step: 'Visited', count: 200 }, { step: 'Viewed a service', count: 50 }, { step: 'Opened contact', count: 0 }, { step: 'Submitted', count: 0 }]);
    expect(rows[1]).toMatchObject({ ofFirstPct: 25, ofPreviousPct: 25 });
    expect(rows[3]!.ofPreviousPct).toBeNull();
    expect(funnelRows(undefined)).toEqual([]);
    expect(funnelRows([{ step: 'Visited', count: 0 }, { step: 'X', count: 0 }])[1]!.ofFirstPct).toBeNull();
    expect(funnelHasData({ enquiry: [{ step: 'a', count: 0 }], partner: [], contact_clicks: 0 })).toBe(false);
    expect(funnelHasData({ enquiry: [{ step: 'a', count: 1 }], partner: [], contact_clicks: 0 })).toBe(true);
  });
});

describe('insights pass-through', () => {
  it('shows nothing and flags insufficient data when the API returns none', () => {
    const r = readInsights({ insights: [], min_sample: 30, note: 'Not enough data yet' });
    expect(r).toMatchObject({ insights: [], insufficient: true, minSample: 30, note: 'Not enough data yet' });
  });
  it('keeps text, sample size and comparison verbatim', () => {
    const r = readInsights({ insights: [{ key: 'top_service', text: 'GST is most viewed.', sample_size: 80, comparison: { previous_views: 12 } }], min_sample: 30, note: null });
    expect(r.insufficient).toBe(false);
    expect(r.insights[0]).toMatchObject({ text: 'GST is most viewed.', sample_size: 80, suggestion: null });
    expect(describeComparison(r.insights[0]!.comparison)).toContain('12 views');
    expect(describeComparison(null)).toBeNull();
  });
  it('tolerates malformed payloads', () => {
    expect(readInsights(null).insufficient).toBe(true);
    expect(readInsights({ insights: [{ text: '' }, { nope: 1 }] }).insights).toEqual([]);
  });
});

describe('BI', () => {
  it('knows when there is no data at all', () => {
    expect(biHasData({ services: [], funnel: { website_enquiries: 0 }, recruitment: { applications: 0 }, followup_effectiveness: { completed: 0 }, revenue_trend: [] })).toBe(false);
    expect(biHasData({ services: [{ name: 'GST', leads: 2 }] })).toBe(true);
    expect(biHasData(undefined)).toBe(false);
  });
});

describe('automation', () => {
  const rules = [{ code: 'a', trigger_type: 'schedule' as const }, { code: 'b', trigger_type: 'event' as const }];
  it('retry only for failed scheduled executions under the limit', () => {
    expect(canRetry({ status: 'failed', attempts: 1, rule_code: 'a' }, rules)).toBe(true);
    expect(canRetry({ status: 'failed', attempts: 3, rule_code: 'a' }, rules)).toBe(false);
    expect(canRetry({ status: 'failed', attempts: 1, rule_code: 'b' }, rules)).toBe(false);
    expect(canRetry({ status: 'success', attempts: 1, rule_code: 'a' }, rules)).toBe(false);
    expect(retryBlockedReason({ status: 'failed', attempts: 3, rule_code: 'a' }, rules)).toMatch(/limit/);
    expect(retryBlockedReason({ status: 'failed', attempts: 1, rule_code: 'b' }, rules)).toMatch(/Event/);
    expect(retryBlockedReason({ status: 'success', attempts: 1, rule_code: 'a' }, rules)).toBeNull();
  });
  it('validates the interval like the CHECK constraint', () => {
    expect(validateInterval('15')).toEqual({ ok: true, value: 15 });
    expect(validateInterval('0').ok).toBe(false);
    expect(validateInterval('10081').ok).toBe(false);
    expect(validateInterval('1.5').ok).toBe(false);
    expect(validateInterval('').ok).toBe(false);
    expect(describeInterval(60)).toBe('Every 1 hour');
    expect(describeInterval(1440)).toBe('Every 1 day');
    expect(describeInterval(45)).toBe('Every 45 minutes');
    expect(describeInterval(null)).toBe('Not set');
  });
  it('detects failures reported inside a successful response', () => {
    expect(runResultError({ failed: true, error: 'boom' })).toBe('boom');
    expect(runResultError({ failed: true })).toBe('The run failed.');
    expect(runResultError({ processed: 3 })).toBeNull();
    expect(runResultError(null)).toBeNull();
  });
  it('counts statuses and ignores unknown ones', () => {
    expect(outboxCounts([{ status: 'queued' }, { status: 'queued' }, { status: 'dead' }, { status: 'weird' }])).toMatchObject({ queued: 2, dead: 1, sent: 0 });
    expect(waCounts([{ status: 'opened' }])).toMatchObject({ opened: 1, sent: 0, delivered: 0 });
    expect(countStatuses(['x'] as const, [])).toEqual({ x: 0 });
  });
  it('masks recipients', () => {
    expect(maskRecipient('rahul@example.com')).toBe('ra***@example.com');
    expect(maskRecipient('+919876543210')).toBe('********3210');
    expect(maskRecipient('12')).toBe('***');
  });
  it('labels an opened chat as not confirmed sent', () => {
    expect(WA_STATUS_LABEL.opened).toMatch(/not confirmed/);
  });
});

describe('settings validation', () => {
  const s = (k: string) => settingSpec(k)!;
  it('validates integers and ranges', () => {
    expect(validateSetting(s('escalate_after_hours'), '48')).toEqual({ ok: true, value: 48 });
    expect(validateSetting(s('escalate_after_hours'), '0').ok).toBe(false);
    expect(validateSetting(s('escalate_after_hours'), '4.5').ok).toBe(false);
    expect(validateSetting(s('escalate_after_hours'), '-3').ok).toBe(false);
    expect(validateSetting(s('escalate_after_hours'), '').ok).toBe(false);
    expect(validateSetting(s('commission_hold_days'), '0')).toEqual({ ok: true, value: 0 });
    expect(validateSetting(s('min_insight_sample'), '2')).toMatchObject({ ok: false });
  });
  it('allows two decimals for percentages within 0..100', () => {
    expect(validateSetting(s('default_partner_pct'), '37.5')).toEqual({ ok: true, value: 37.5 });
    expect(validateSetting(s('default_partner_pct'), '100.5').ok).toBe(false);
    expect(validateSetting(s('default_partner_pct'), '12.345').ok).toBe(false);
  });
  it('validates booleans', () => {
    expect(validateSetting(s('tracking_enabled'), 'false')).toEqual({ ok: true, value: false });
    expect(validateSetting(s('tracking_enabled'), 'maybe').ok).toBe(false);
  });
  it('validates origins', () => {
    expect(validateSetting(s('allowed_origins'), 'https://a.com\nhttps://a.com/\nhttps://www.a.com')).toEqual({ ok: true, value: ['https://a.com', 'https://www.a.com'] });
    expect(validateSetting(s('allowed_origins'), '').ok).toBe(false);
    expect(validateSetting(s('allowed_origins'), 'http://a.com').ok).toBe(false);
    expect(validateSetting(s('allowed_origins'), 'https://a.com/path').ok).toBe(false);
    expect(validateSetting(s('allowed_origins'), 'not a url').ok).toBe(false);
    expect(validateSetting(s('allowed_origins'), 'http://localhost').ok).toBe(true);
  });
  it('round-trips stored values to inputs', () => {
    expect(settingToInput(s('tracking_enabled'), true)).toBe('true');
    expect(settingToInput(s('allowed_origins'), ['https://a.com', 'https://b.com'])).toBe('https://a.com\nhttps://b.com');
    expect(settingToInput(s('escalate_after_hours'), 48)).toBe('48');
  });
});

describe('audit filters', () => {
  const base = { actor: '', table: '', action: '', range: { from: '', to: '' } };
  it('accepts empty filters and optional range', () => {
    expect(validateAuditFilters(base)).toBeNull();
    expect(auditBounds({ from: '', to: '' })).toEqual({});
    expect(auditBounds({ from: '2026-11-01', to: '2026-11-01' })).toEqual({ from: '2026-10-31T18:30:00.000Z', to: '2026-11-01T18:30:00.000Z' });
  });
  it('rejects malformed values', () => {
    expect(validateAuditFilters({ ...base, actor: 'abc' })).toMatch(/user id/);
    expect(validateAuditFilters({ ...base, table: 'x; drop' })).toMatch(/Table/);
    expect(validateAuditFilters({ ...base, range: { from: '2026-11-05', to: '2026-11-01' } }, '2026-11-30')).toMatch(/on or before/);
    expect(validateAuditFilters({ ...base, actor: '123e4567-e89b-12d3-a456-426614174000', table: 'clients' })).toBeNull();
  });
});

describe('comms validation', () => {
  it('validates announcements', () => {
    expect(validateAnnouncement('Hi', 'x')).toEqual({ title: 'Title needs at least 3 characters.', body: 'Message needs at least 3 characters.' });
    expect(validateAnnouncement('Holiday notice', 'Office closed Monday.')).toEqual({});
    expect(validateAnnouncement('t'.repeat(121), 'ok ok').title).toMatch(/120/);
    expect(validateAnnouncement('okay', 'b'.repeat(2001)).body).toMatch(/2000/);
  });
  it('validates replies', () => {
    expect(validateReply(' a ')).toMatch(/at least/);
    expect(validateReply('Thanks, done.')).toBeNull();
    expect(validateReply('x'.repeat(4001))).toMatch(/under/);
  });
});

import { chunk } from './logic';
describe('chunk', () => { it('splits lists', () => { expect(chunk([1, 2, 3], 2)).toEqual([[1, 2], [3]]); expect(chunk([], 2)).toEqual([]); }); });
