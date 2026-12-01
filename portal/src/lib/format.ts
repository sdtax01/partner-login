import { formatDistanceToNowStrict } from 'date-fns';

export const IST = 'Asia/Kolkata';
const IST_OFFSET = '+05:30'; // India has no DST

export function toNumber(v: unknown): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
}

export interface InrOptions { fractionDigits?: number; symbol?: string; compact?: boolean }

/** en-IN grouping (12,34,567.00). Whole amounts drop the paise unless fractionDigits is forced. */
export function formatInr(value: unknown, opts: InrOptions = {}): string {
  if (value === null || value === undefined || value === '') return '—';
  const n = toNumber(value);
  const symbol = opts.symbol ?? '₹';
  if (opts.compact && Math.abs(n) >= 1e5) {
    const [div, suffix] = Math.abs(n) >= 1e7 ? [1e7, ' Cr'] : [1e5, ' L'];
    return `${n < 0 ? '-' : ''}${symbol}${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Math.abs(n) / div)}${suffix}`;
  }
  const hasPaise = Math.round(n * 100) % 100 !== 0;
  const digits = opts.fractionDigits ?? (hasPaise ? 2 : 0);
  const body = new Intl.NumberFormat('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Math.abs(n));
  return `${n < 0 ? '-' : ''}${symbol}${body}`;
}

export function formatNumber(value: unknown): string {
  return new Intl.NumberFormat('en-IN').format(toNumber(value));
}

function toDate(v: string | Date): Date {
  if (v instanceof Date) return v;
  // plain dates (YYYY-MM-DD) are calendar dates, not instants: anchor at IST midday so they never shift
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00${IST_OFFSET}`) : new Date(v);
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-IN', { timeZone: IST, ...opts });
const valid = (d: Date) => !Number.isNaN(d.getTime());

export function formatDate(v: string | Date | null | undefined): string {
  if (!v) return '—';
  const d = toDate(v);
  return valid(d) ? fmt({ day: '2-digit', month: 'short', year: 'numeric' }).format(d) : '—';
}
export function formatDateTime(v: string | Date | null | undefined): string {
  if (!v) return '—';
  const d = toDate(v);
  return valid(d) ? fmt({ day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(d) : '—';
}
export function formatTime(v: string | Date | null | undefined): string {
  if (!v) return '—';
  const d = toDate(v);
  return valid(d) ? fmt({ hour: 'numeric', minute: '2-digit', hour12: true }).format(d) : '—';
}
export function formatRelative(v: string | Date | null | undefined): string {
  if (!v) return '';
  const d = toDate(v);
  return valid(d) ? `${formatDistanceToNowStrict(d, { addSuffix: true })}` : '';
}

/** 'YYYY-MM-DD' for the IST calendar day of an instant. */
export function istDateKey(v: string | Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: IST, year: 'numeric', month: '2-digit', day: '2-digit' }).format(toDate(v));
  return parts;
}

/** Value for <input type="datetime-local"> (IST wall clock). */
export function isoToIstInput(iso: string | Date): string {
  const d = toDate(iso);
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: IST, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '00';
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}`;
}
/** IST wall-clock string from a datetime-local input -> UTC ISO instant. */
export function istInputToIso(local: string): string {
  const withSeconds = /T\d{2}:\d{2}$/.test(local) ? `${local}:00` : local;
  return new Date(`${withSeconds}${IST_OFFSET}`).toISOString();
}
/** Start/end instants of an IST calendar day. */
export function istDayStart(key: string): Date { return new Date(`${key}T00:00:00${IST_OFFSET}`); }
export function istDayEnd(key: string): Date { return new Date(`${key}T23:59:59.999${IST_OFFSET}`); }

export function formatMonth(ym: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return ym;
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', month: 'short', year: 'numeric' }).format(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)));
}

/** Last 10 digits of a mobile number, or null when it cannot be a 10-digit Indian mobile. */
export function normMobile(v: string | null | undefined): string | null {
  const d = (v ?? '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : null;
}
export function formatMobile(v: string | null | undefined): string {
  const n = normMobile(v);
  return n ? `+91 ${n.slice(0, 5)} ${n.slice(5)}` : v || '—';
}
export function isValidIndianMobile(v: string): boolean {
  const n = normMobile(v);
  return !!n && /^[6-9]\d{9}$/.test(n);
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1]![0]! : '')).toUpperCase() || '?';
}
