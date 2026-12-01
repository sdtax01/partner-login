import type { ExportColumn } from '@/lib/export';
import { toNumber } from '@/lib/format';
import { asArray, jsonText } from './logic';
import type { AuditRow, TrendPoint } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'YYYY-MM-DD' -> '07 Mar' (no Date parsing, so no timezone drift). Anything else is returned unchanged. */
export function shortDay(key: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(key);
  return m ? `${m[3]} ${MONTHS[Number(m[2]) - 1] ?? m[2]}` : key;
}

export type TrendMetric = 'visitors' | 'sessions' | 'page_views';
export interface TrendRow extends Record<string, string | number | null> { label: string; current: number; previous: number | null }

/**
 * Lines a previous-period series up with the current one by day index. The previous value is null (a gap, never 0)
 * when the previous period has no row for that position, so nothing is invented.
 */
export function alignTrend(cur: unknown, prev: unknown | null, metric: TrendMetric): TrendRow[] {
  const c = asArray<TrendPoint>(cur);
  const p = prev === null ? null : asArray<TrendPoint>(prev);
  return c.map((d, i) => {
    const before = p?.[i];
    return { label: shortDay(String(d.day)), current: toNumber(d[metric]), previous: p === null || !before ? null : toNumber(before[metric]) };
  });
}

/** snake_case / lower-case labels from the database -> Title Case words. */
export function humanize(s: string | null | undefined): string {
  if (!s) return 'Unknown';
  return s.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());
}

export const EVENT_LABEL: Record<string, string> = {
  page_view: 'Viewed page', service_view: 'Viewed service', whatsapp_click: 'Clicked WhatsApp', phone_click: 'Clicked phone', email_click: 'Clicked email', cta_click: 'Clicked a call-to-action',
  contact_opened: 'Opened contact', enquiry_started: 'Started enquiry', enquiry_submitted: 'Submitted enquiry', partner_page_view: 'Viewed partner page',
  become_partner_click: 'Clicked Become a Partner', registration_started: 'Started application', registration_submitted: 'Submitted application',
};
export const eventLabel = (t: string) => EVENT_LABEL[t] ?? humanize(t);

/** True when a total-less list of metric values proves nothing was recorded. */
export const allZero = (vals: unknown[]) => vals.every((v) => toNumber(v) === 0);

/* ---------------------------------------------------------------- audit CSV */
export const auditCsvColumns = (names: Record<string, string>): ExportColumn<AuditRow>[] => [
  { header: 'Time (UTC)', value: (r) => r.occurred_at },
  { header: 'Actor', value: (r) => (r.actor_id ? names[r.actor_id] ?? r.actor_id : 'System') },
  { header: 'Actor id', value: (r) => r.actor_id ?? '' },
  { header: 'Role', value: (r) => r.actor_role ?? '' },
  { header: 'Action', value: (r) => r.action },
  { header: 'Table', value: (r) => r.table_name },
  { header: 'Record', value: (r) => r.record_id ?? '' },
  { header: 'Before', value: (r) => jsonText(r.old_data) },
  { header: 'After', value: (r) => jsonText(r.new_data) },
];

/** Keys whose values are masked in the on-screen diff and in exports of audit payloads. */
const SENSITIVE = /(password|token|secret|otp|pan|aadhaar|aadhar|account_no|account_number|ifsc|upi)/i;
export function redact(v: unknown, depth = 0): unknown {
  if (depth > 6) return v;
  if (Array.isArray(v)) return v.map((x) => redact(x, depth + 1));
  if (typeof v === 'object' && v !== null) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, SENSITIVE.test(k) && x ? '[hidden]' : redact(x, depth + 1)]));
  return v;
}

/** Fields that differ between old and new row data (for the audit detail view). */
export function changedFields(oldData: unknown, newData: unknown): Array<{ field: string; before: unknown; after: unknown }> {
  const o = (typeof oldData === 'object' && oldData && !Array.isArray(oldData) ? oldData : {}) as Record<string, unknown>;
  const n = (typeof newData === 'object' && newData && !Array.isArray(newData) ? newData : {}) as Record<string, unknown>;
  return [...new Set([...Object.keys(o), ...Object.keys(n)])].sort()
    .filter((k) => JSON.stringify(o[k]) !== JSON.stringify(n[k]))
    .map((k) => ({ field: k, before: o[k], after: n[k] }));
}

/** Support inbox helpers */
export type SupportFilter = 'open' | 'in_progress' | 'closed' | 'all';
export function filterSupport<T extends { status: string }>(rows: T[], f: SupportFilter): T[] { return f === 'all' ? rows : rows.filter((r) => r.status === f); }
