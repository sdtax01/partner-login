import { istDateKey, istDayStart, toNumber } from '@/lib/format';
import { OUTBOX_STATUSES, WA_STATUSES, type AnalyticsFunnel, type AnalyticsInsights, type AutomationExecution, type AutomationRule, type FunnelStep, type InsightItem, type OutboxStatus, type WaStatus } from './types';

/* ------------------------------------------------------------------ date ranges (IST calendar days) */
export interface DayRange { from: string; to: string }
export interface Bounds { from: string; to: string }
export const MAX_RANGE_DAYS = 366;
const DAY = 86_400_000;

export function presetRange(days: number, now: Date = new Date()): DayRange {
  return { from: istDateKey(new Date(now.getTime() - (days - 1) * DAY)), to: istDateKey(now) };
}

/** Whole IST days in the range, inclusive. */
export function rangeDays(r: DayRange): number {
  return Math.round((istDayStart(r.to).getTime() - istDayStart(r.from).getTime()) / DAY) + 1;
}

export function validateDayRange(r: DayRange, today: string = istDateKey()): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.from) || !/^\d{4}-\d{2}-\d{2}$/.test(r.to)) return 'Choose both a start and an end date.';
  if (r.from > r.to) return 'The start date must be on or before the end date.';
  if (r.to > today) return 'The end date cannot be in the future.';
  if (rangeDays(r) > MAX_RANGE_DAYS) return `Choose a range of at most ${MAX_RANGE_DAYS} days.`;
  return null;
}

/** [from, to) as instants: IST midnight of the first day up to IST midnight after the last day. null when invalid. */
export function toBounds(r: DayRange, today?: string): Bounds | null {
  if (validateDayRange(r, today)) return null;
  return { from: istDayStart(r.from).toISOString(), to: new Date(istDayStart(r.to).getTime() + DAY).toISOString() };
}

/** The period of identical length that ends where `b` starts (matches what analytics_insights compares against). */
export function previousBounds(b: Bounds): Bounds {
  const len = new Date(b.to).getTime() - new Date(b.from).getTime();
  return { from: new Date(new Date(b.from).getTime() - len).toISOString(), to: b.from };
}

/* ------------------------------------------------------------------ numbers */
/** Percentage change; null when there is no previous value to compare with (never 0 or infinity). */
export function pctChange(cur: number, prev: number | null | undefined): number | null {
  if (prev === null || prev === undefined || !Number.isFinite(prev) || prev === 0) return null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}
export function describeChange(cur: number, prev: number | null | undefined, unit = ''): string {
  if (prev === null || prev === undefined) return 'No previous-period figure';
  if (prev === 0) return cur === 0 ? 'Same as previous period (0)' : 'Previous period had none';
  const p = pctChange(cur, prev)!;
  const word = p > 0 ? 'Up' : p < 0 ? 'Down' : 'No change';
  return p === 0 ? `No change vs previous (${prev}${unit})` : `${word} ${Math.abs(p)}% vs previous (${prev}${unit})`;
}
export function ratioPct(num: number, den: number): number | null {
  return den > 0 ? Math.round((num / den) * 1000) / 10 : null;
}
export function formatPct(v: number | null | undefined): string { return v === null || v === undefined ? '—' : `${v}%`; }
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

/* ------------------------------------------------------------------ defensive parsing of RPC output */
export const asArray = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** True when the overview proves there was no recorded traffic (so the honest empty state is shown instead of zero-filled charts). */
export function hasNoTraffic(o: { sessions?: unknown; page_views?: unknown } | null | undefined): boolean {
  return !!o && toNumber(o.sessions) === 0 && toNumber(o.page_views) === 0;
}

export interface FunnelRow extends FunnelStep { ofFirstPct: number | null; ofPreviousPct: number | null }
/** Adds conversion figures to funnel steps exactly as returned. Percentages are null when the denominator is 0. */
export function funnelRows(steps: FunnelStep[] | undefined): FunnelRow[] {
  const list = asArray<FunnelStep>(steps).map((s) => ({ step: String(s.step), count: toNumber(s.count) }));
  const first = list[0]?.count ?? 0;
  return list.map((s, i) => ({ ...s, ofFirstPct: ratioPct(s.count, first), ofPreviousPct: i === 0 ? null : ratioPct(s.count, list[i - 1]!.count) }));
}
export function funnelHasData(f: AnalyticsFunnel | undefined): boolean {
  return !!f && [...asArray<FunnelStep>(f.enquiry), ...asArray<FunnelStep>(f.partner)].some((s) => toNumber(s.count) > 0);
}

/**
 * Insights are passed through exactly as the API produced them (SQL withholds any insight whose sample is below `min_sample`).
 * Nothing is added, merged or rephrased here. `insufficient` is true when the API returned none.
 */
export function readInsights(raw: unknown): { insights: InsightItem[]; minSample: number | null; note: string | null; insufficient: boolean } {
  const r = isRecord(raw) ? (raw as Partial<AnalyticsInsights>) : {};
  const insights = asArray<Record<string, unknown>>(r.insights)
    .filter((i) => typeof i.text === 'string' && i.text.length > 0)
    .map((i) => ({
      key: String(i.key ?? i.text), text: String(i.text), sample_size: toNumber(i.sample_size),
      comparison: isRecord(i.comparison) ? i.comparison : null, suggestion: typeof i.suggestion === 'string' ? i.suggestion : null,
    }));
  const minSample = r.min_sample === null || r.min_sample === undefined ? null : toNumber(r.min_sample);
  return { insights, minSample, note: typeof r.note === 'string' ? r.note : null, insufficient: insights.length === 0 };
}

/** Human description of an insight's comparison object, using only fields the API returned. */
export function describeComparison(c: Record<string, unknown> | null): string | null {
  if (!c) return null;
  const parts: string[] = [];
  if (c.previous_views !== undefined) parts.push(`${toNumber(c.previous_views)} views of this service in the previous period`);
  if (c.sessions !== undefined) parts.push(`${toNumber(c.sessions)} sessions in the previous period`);
  return parts.length ? `Compared with ${parts.join(', ')}.` : null;
}

/* ------------------------------------------------------------------ BI */
export function biHasData(b: { services?: unknown[]; funnel?: Record<string, unknown>; recruitment?: Record<string, unknown>; followup_effectiveness?: Record<string, unknown>; revenue_trend?: unknown[] } | undefined): boolean {
  if (!b) return false;
  const nums = [b.funnel, b.recruitment, b.followup_effectiveness].flatMap((o) => Object.values(o ?? {})).map(toNumber);
  return asArray(b.services).some((s) => { const r = s as Record<string, unknown>; return [r.website_views, r.leads, r.onboarded, r.eligible_revenue].some((v) => toNumber(v) > 0); })
    || asArray(b.revenue_trend).length > 0 || nums.some((n) => n > 0);
}

/* ------------------------------------------------------------------ automation */
export const MAX_RETRIES = 3; // mirrors retry_execution (attempts >= 3 is rejected)
export function canRetry(e: Pick<AutomationExecution, 'status' | 'attempts' | 'rule_code'>, rules: Pick<AutomationRule, 'code' | 'trigger_type'>[]): boolean {
  return e.status === 'failed' && e.attempts < MAX_RETRIES && rules.some((r) => r.code === e.rule_code && r.trigger_type === 'schedule');
}
export function retryBlockedReason(e: Pick<AutomationExecution, 'status' | 'attempts' | 'rule_code'>, rules: Pick<AutomationRule, 'code' | 'trigger_type'>[]): string | null {
  if (e.status !== 'failed') return null;
  if (e.attempts >= MAX_RETRIES) return `Retry limit (${MAX_RETRIES}) reached`;
  if (!rules.some((r) => r.code === e.rule_code && r.trigger_type === 'schedule')) return 'Event executions cannot be replayed';
  return null;
}
/** Mirrors automation_rules.interval_minutes CHECK (1..10080). */
export function validateInterval(raw: string): { ok: true; value: number } | { ok: false; error: string } {
  if (!/^\d+$/.test(raw.trim())) return { ok: false, error: 'Enter a whole number of minutes.' };
  const n = Number(raw.trim());
  return n >= 1 && n <= 10080 ? { ok: true, value: n } : { ok: false, error: 'Interval must be between 1 minute and 10080 minutes (7 days).' };
}
export function describeInterval(m: number | null): string {
  if (!m) return 'Not set';
  if (m % 1440 === 0) return `Every ${m / 1440} day${m === 1440 ? '' : 's'}`;
  if (m % 60 === 0) return `Every ${m / 60} hour${m === 60 ? '' : 's'}`;
  return `Every ${m} minutes`;
}
/** A run_automation_now / retry_execution result that reports failure inside a 200 response. */
export function runResultError(res: unknown): string | null {
  return isRecord(res) && res.failed === true ? (typeof res.error === 'string' && res.error ? res.error : 'The run failed.') : null;
}
export function summariseRun(res: unknown): string {
  if (!isRecord(res)) return 'Run finished.';
  const bits = Object.entries(res).filter(([, v]) => typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean').slice(0, 6).map(([k, v]) => `${k.replace(/_/g, ' ')}: ${String(v)}`);
  return bits.length ? `Run finished. ${bits.join(', ')}.` : 'Run finished.';
}
export function ruleActions(a: unknown): string[] { return asArray<unknown>(a).filter((x): x is string => typeof x === 'string'); }

/** Zero-filled status counts from a list of status values (only statuses the schema knows; anything else is ignored). */
export function countStatuses<S extends string>(all: readonly S[], rows: Array<{ status: string }>): Record<S, number> {
  const out = Object.fromEntries(all.map((s) => [s, 0])) as Record<S, number>;
  for (const r of rows) if ((all as readonly string[]).includes(r.status)) out[r.status as S] += 1;
  return out;
}
export const outboxCounts = (rows: Array<{ status: string }>) => countStatuses<OutboxStatus>(OUTBOX_STATUSES, rows);
export const waCounts = (rows: Array<{ status: string }>) => countStatuses<WaStatus>(WA_STATUSES, rows);

/** Recipients are personal data: show enough to recognise, not enough to copy. */
export function maskRecipient(v: string): string {
  if (v.includes('@')) { const [u, d] = v.split('@'); return `${(u ?? '').slice(0, 2)}***@${d}`; }
  const digits = v.replace(/\D/g, '');
  return digits.length >= 4 ? `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}` : '***';
}

/** Words shown for WhatsApp states. 'sent'/'delivered' appear only because the DB recorded them from a provider response. */
export const WA_STATUS_LABEL: Record<WaStatus, string> = {
  scheduled: 'Scheduled', due: 'Due', opened: 'Chat opened by partner (not confirmed sent)', sent: 'Sent (provider recorded)', delivered: 'Delivered (provider recorded)', failed: 'Failed', cancelled: 'Cancelled',
};
export const OUTBOX_STATUS_LABEL: Record<OutboxStatus, string> = { queued: 'Queued', sending: 'Sending', sent: 'Sent', delivered: 'Delivered', failed: 'Failed (will retry)', dead: 'Dead (gave up)' };

/* ------------------------------------------------------------------ settings */
export type SettingKind = 'int' | 'number' | 'bool' | 'origins';
export interface SettingSpec { key: string; label: string; kind: SettingKind; min?: number; max?: number; unit?: string; help: string }
export const SETTING_SPECS: SettingSpec[] = [
  { key: 'default_partner_pct', label: 'Default partner share', kind: 'number', min: 0, max: 100, unit: '%', help: 'Starter agreement share for newly approved partners.' },
  { key: 'initial_followup_hours', label: 'First follow-up after new lead', kind: 'int', min: 1, max: 168, unit: 'hours', help: 'Created automatically after a new lead.' },
  { key: 'reminder_before_hours', label: 'Reminder before due', kind: 'int', min: 1, max: 168, unit: 'hours', help: 'Partners are notified this long before a follow-up is due.' },
  { key: 'reminder_overdue_after_hours', label: 'Flag overdue after', kind: 'int', min: 1, max: 168, unit: 'hours', help: 'A follow-up is flagged overdue this long after its due time.' },
  { key: 'escalate_after_hours', label: 'Escalate to admin after', kind: 'int', min: 1, max: 720, unit: 'hours', help: 'Overdue follow-ups are escalated after this long.' },
  { key: 'inactive_lead_days', label: 'Inactive lead after', kind: 'int', min: 1, max: 365, unit: 'days', help: 'Leads with no activity for this long are flagged.' },
  { key: 'commission_hold_days', label: 'Commission hold period', kind: 'int', min: 0, max: 90, unit: 'days', help: 'Days between approval and payable. 0 means no hold.' },
  { key: 'tracking_enabled', label: 'Website analytics collection', kind: 'bool', help: 'Master switch. When off, no new visits are recorded.' },
  { key: 'session_timeout_minutes', label: 'Active session window', kind: 'int', min: 1, max: 240, unit: 'minutes', help: 'A visitor counts as live if seen within this window.' },
  { key: 'analytics_retention_days', label: 'Raw analytics retention', kind: 'int', min: 30, max: 1825, unit: 'days', help: 'Raw website events older than this are purged.' },
  { key: 'min_insight_sample', label: 'Minimum sample for insights', kind: 'int', min: 5, max: 1000, help: 'Insights are withheld until at least this many sessions or events exist.' },
  { key: 'allowed_origins', label: 'Allowed website origins', kind: 'origins', help: 'One origin per line, e.g. https://example.com. Only these sites can send analytics and applications.' },
];
export const settingSpec = (key: string) => SETTING_SPECS.find((s) => s.key === key);

export function settingToInput(spec: SettingSpec, value: unknown): string {
  if (spec.kind === 'bool') return value === true ? 'true' : 'false';
  if (spec.kind === 'origins') return asArray<unknown>(value).filter((x): x is string => typeof x === 'string').join('\n');
  return value === null || value === undefined ? '' : String(value);
}

export type SettingResult = { ok: true; value: number | boolean | string[] } | { ok: false; error: string };
export function validateSetting(spec: SettingSpec, raw: string): SettingResult {
  const t = raw.trim();
  if (spec.kind === 'bool') return t === 'true' || t === 'false' ? { ok: true, value: t === 'true' } : { ok: false, error: 'Choose on or off.' };
  if (spec.kind === 'origins') {
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return { ok: false, error: 'Add at least one origin, otherwise no website can connect.' };
    if (lines.length > 20) return { ok: false, error: 'At most 20 origins.' };
    const out: string[] = [];
    for (const l of lines) {
      let u: URL;
      try { u = new URL(l); } catch { return { ok: false, error: `"${l}" is not a valid URL.` }; }
      const local = u.hostname === 'localhost';
      if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) return { ok: false, error: `"${l}" must start with https://.` };
      if (l.replace(/\/$/, '') !== u.origin) return { ok: false, error: `"${l}" must be just the origin (scheme and host, no path).` };
      if (!out.includes(u.origin)) out.push(u.origin);
    }
    return { ok: true, value: out };
  }
  const pattern = spec.kind === 'int' ? /^\d+$/ : /^\d+(\.\d{1,2})?$/;
  if (!t) return { ok: false, error: 'Enter a value.' };
  if (!pattern.test(t)) return { ok: false, error: spec.kind === 'int' ? 'Enter a whole number.' : 'Enter a number with at most 2 decimals.' };
  const n = Number(t);
  if (spec.min !== undefined && n < spec.min) return { ok: false, error: `Must be at least ${spec.min}${spec.unit ? ` ${spec.unit}` : ''}.` };
  if (spec.max !== undefined && n > spec.max) return { ok: false, error: `Must be at most ${spec.max}${spec.unit ? ` ${spec.unit}` : ''}.` };
  return { ok: true, value: n };
}
export const sameSettingValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/* ------------------------------------------------------------------ audit logs */
export interface AuditFilters { actor: string; table: string; action: string; range: DayRange }
export const AUDIT_ACTIONS = ['INSERT', 'UPDATE', 'DELETE'] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function validateAuditFilters(f: AuditFilters, today?: string): string | null {
  if (f.actor && !UUID.test(f.actor)) return 'Actor must be a user id.';
  if (f.table && !/^[a-z][a-z0-9_]{0,62}$/.test(f.table.trim())) return 'Table names use lower-case letters, digits and underscores.';
  if (f.range.from || f.range.to) { const e = validateDayRange(f.range, today); if (e) return e; }
  return null;
}
/** Audit range is optional: empty means all time. */
export function auditBounds(r: DayRange): { from?: string; to?: string } {
  return { ...(r.from ? { from: istDayStart(r.from).toISOString() } : {}), ...(r.to ? { to: new Date(istDayStart(r.to).getTime() + DAY).toISOString() } : {}) };
}
export const AUDIT_LIMIT = 500;
export const jsonText = (v: unknown): string => (v === null || v === undefined ? '' : JSON.stringify(v));

/* ------------------------------------------------------------------ announcements / support / feedback */
export function validateAnnouncement(title: string, body: string): { title?: string; body?: string } {
  const e: { title?: string; body?: string } = {};
  const t = title.trim(); const b = body.trim();
  if (t.length < 3) e.title = 'Title needs at least 3 characters.'; else if (t.length > 120) e.title = 'Title can be at most 120 characters.';
  if (b.length < 3) e.body = 'Message needs at least 3 characters.'; else if (b.length > 2000) e.body = 'Message can be at most 2000 characters.';
  return e;
}
export function validateReply(text: string, min = 2, max = 4000): string | null {
  const n = text.trim().length;
  return n < min ? `Write at least ${min} characters.` : n > max ? `Keep it under ${max} characters.` : null;
}


export function chunk<T>(list: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}
