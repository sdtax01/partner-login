/** Pure admin-portal logic (validation, filtering, state derivation). No I/O so it is unit-tested directly. */
import { AppError } from '@/lib/errors';
import { istDateKey, normMobile } from '@/lib/format';
import type { ClientStatus } from '@/lib/types';
import { STAFF_MODULES } from './permissions';
import type { AdminClient, ApplicationStatus, PartnerApplication, StaffRow } from './types';

export type FieldErrors<K extends string = string> = Partial<Record<K, string>>;
const hasErrors = (e: object) => Object.keys(e).length > 0;

// Same patterns the Edge Function `create-account` enforces (supabase/functions/_shared/core.ts).
export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;
export const MOBILE_RE = /^(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Parses a user-typed decimal. '' -> null (blank). Returns NaN for anything that is not a plain non-negative decimal. */
export function parseDecimal(raw: string, maxDecimals = 2): number | null {
  const v = raw.trim();
  if (v === '') return null;
  if (!new RegExp(`^\\d+(\\.\\d{1,${maxDecimals}})?$`).test(v)) return Number.NaN;
  return Number(v);
}

// ---------------------------------------------------------------- reasons
export const REASON_MIN = 5;
export const REASON_MAX = 500;
export function validateReason(text: string, min = REASON_MIN): string | null {
  const t = text.trim();
  if (!t) return 'A reason is required.';
  if (t.length < min) return `Please give a little more detail (at least ${min} characters).`;
  if (t.length > REASON_MAX) return `Keep it under ${REASON_MAX} characters.`;
  return null;
}

// ---------------------------------------------------------------- accounts
export interface NewAccountInput { kind: 'staff' | 'partner'; full_name: string; email: string; mobile: string; city: string; modules: string[] }
export function validateNewAccount(i: NewAccountInput): FieldErrors<'full_name' | 'email' | 'mobile' | 'city' | 'modules'> {
  const e: FieldErrors<'full_name' | 'email' | 'mobile' | 'city' | 'modules'> = {};
  const name = i.full_name.trim();
  if (name.length < 2) e.full_name = 'Enter the full name.';
  else if (name.length > 120) e.full_name = 'Keep the name under 120 characters.';
  if (!EMAIL_RE.test(i.email.trim())) e.email = 'Enter a valid email address.';
  if (i.kind === 'partner') {
    if (!MOBILE_RE.test(i.mobile.trim())) e.mobile = 'Enter a valid 10-digit Indian mobile number (starting with 6, 7, 8 or 9).';
    if (!i.city.trim()) e.city = 'Enter the city.';
  } else if (i.modules.some((m) => !(STAFF_MODULES as readonly string[]).includes(m))) {
    e.modules = 'One of the selected modules is not recognised.';
  }
  return e;
}
export function accountPayload(i: NewAccountInput) {
  const base = { kind: i.kind, full_name: i.full_name.trim(), email: i.email.trim().toLowerCase() };
  return i.kind === 'staff' ? { ...base, modules: STAFF_MODULES.filter((m) => i.modules.includes(m)) } : { ...base, mobile: i.mobile.trim(), city: i.city.trim() };
}

// ---------------------------------------------------------------- agreements
export interface AgreementInput { service_id: string; share_type: 'percent' | 'fixed'; pct: string; fixed: string; from: string; conditions: string; special: string }
export function validateAgreement(i: AgreementInput): FieldErrors<'pct' | 'fixed' | 'from'> {
  const e: FieldErrors<'pct' | 'fixed' | 'from'> = {};
  if (i.share_type === 'percent') {
    const v = parseDecimal(i.pct);
    if (v === null) e.pct = 'Enter the partner share percentage.';
    else if (Number.isNaN(v) || v > 100) e.pct = 'Enter a percentage between 0 and 100 (up to 2 decimals).';
  } else {
    const v = parseDecimal(i.fixed);
    if (v === null) e.fixed = 'Enter the fixed amount in rupees.';
    else if (Number.isNaN(v) || v >= 1e12) e.fixed = 'Enter a valid amount (up to 2 decimals).';
  }
  if (!DATE_RE.test(i.from) || Number.isNaN(new Date(`${i.from}T00:00:00Z`).getTime())) e.from = 'Choose the effective-from date.';
  return e;
}
/** Arguments for rpc create_agreement. Rates come only from what the admin typed; nothing is defaulted here. */
export function agreementArgs(partnerId: string, i: AgreementInput) {
  const pct = i.share_type === 'percent' ? parseDecimal(i.pct) : null;
  const fixed = i.share_type === 'fixed' ? parseDecimal(i.fixed) : null;
  return {
    p_partner: partnerId, p_service: i.service_id || null, p_share_type: i.share_type, p_pct: pct, p_fixed: fixed, p_from: i.from,
    p_conditions: i.conditions.trim() || null, p_special: i.special.trim() || null,
  };
}

// ---------------------------------------------------------------- services
export interface ServiceInput { slug: string; name: string; category: string; description: string; base_price: string; default_partner_pct: string; sort_order: string }
export type ServiceErrors = FieldErrors<keyof ServiceInput>;
export function validateService(i: ServiceInput, mode: 'create' | 'edit'): ServiceErrors {
  const e: ServiceErrors = {};
  if (mode === 'create' && !SLUG_RE.test(i.slug.trim())) e.slug = 'Use lowercase letters, numbers and single hyphens, e.g. gst-registration.';
  if (mode === 'create' && i.slug.trim().length > 60) e.slug = 'Keep the slug under 60 characters.';
  const n = i.name.trim();
  if (n.length < 2 || n.length > 120) e.name = 'Enter a service name (2 to 120 characters).';
  const c = i.category.trim();
  if (!c || c.length > 60) e.category = 'Enter a category (up to 60 characters).';
  if (i.description.trim().length > 2000) e.description = 'Keep the description under 2000 characters.';
  const bp = parseDecimal(i.base_price);
  if (bp !== null && (Number.isNaN(bp) || bp >= 1e12)) e.base_price = 'Enter a valid amount in rupees, or leave it blank when there is no fixed price.';
  const pct = parseDecimal(i.default_partner_pct);
  if (pct !== null && (Number.isNaN(pct) || pct > 100)) e.default_partner_pct = 'Enter a percentage between 0 and 100, or leave it blank.';
  if (i.sort_order.trim() !== '' && !/^\d{1,6}$/.test(i.sort_order.trim())) e.sort_order = 'Enter a whole number, or leave it blank for the default order.';
  return e;
}
/** Row for insert/update. Blank price / share stay NULL (no invented prices); blank sort order is omitted so the database default applies. */
export function servicePayload(i: ServiceInput, mode: 'create' | 'edit') {
  const p: Record<string, unknown> = {
    name: i.name.trim(), category: i.category.trim(), description: i.description.trim() || null,
    base_price: parseDecimal(i.base_price), default_partner_pct: parseDecimal(i.default_partner_pct),
  };
  if (i.sort_order.trim() !== '') p.sort_order = Number(i.sort_order.trim());
  if (mode === 'create') p.slug = i.slug.trim();
  return p;
}
export const hasFieldErrors = hasErrors;

// ---------------------------------------------------------------- Edge Function responses
const FN_MESSAGES: Record<string, string> = {
  application_rejected: 'This application has already been rejected, so it cannot be approved.',
  not_found: 'We could not find that record. Refresh and try again.',
  user_exists_or_failed: 'A login for this email already exists or could not be created. Check the email address, or ask the platform owner to look at the existing account.',
  approval_failed: 'The approval could not be completed and nothing was created. Please try again.',
  create_failed: 'The account could not be created and nothing was saved. Please try again.',
  not_configured: 'The server is not fully configured yet. Please contact the platform owner.',
};
/** Maps an Edge Function HTTP failure to a safe, friendly AppError. Raw server detail is never shown. */
export function functionError(status: number, code?: string): AppError {
  if (code && FN_MESSAGES[code]) return new AppError(FN_MESSAGES[code]!, status === 409 ? 'conflict' : status === 404 ? 'notfound' : 'unknown', code);
  switch (status) {
    case 401: return new AppError('Your session has expired. Please sign in again.', 'auth', code);
    case 403: return new AppError('Only a super admin can do this.', 'permission', code);
    case 404: return new AppError(FN_MESSAGES.not_found!, 'notfound', code);
    case 409: return new AppError('This record changed while you were working. Refresh and try again.', 'conflict', code);
    case 413: case 422: return new AppError('Some of the details entered are not valid. Please check the form.', 'validation', code);
    case 429: return new AppError('Too many attempts. Please wait a minute and try again.', 'validation', code);
    default: return new AppError('Something went wrong on the server. Please try again, or contact the platform owner if it continues.', 'unknown', code);
  }
}

// ---------------------------------------------------------------- applications
export interface ApplicationFilter { status: ApplicationStatus | 'all'; q: string }
export function filterApplications(rows: readonly PartnerApplication[], f: ApplicationFilter): PartnerApplication[] {
  const q = f.q.trim().toLowerCase();
  const digits = q.replace(/\D/g, '');
  return rows.filter((a) => {
    if (f.status !== 'all' && a.status !== f.status) return false;
    if (!q) return true;
    return [a.full_name, a.application_code, a.email, a.city].some((v) => v.toLowerCase().includes(q)) || (digits.length >= 3 && a.mobile_norm.includes(digits));
  });
}
export function countApplications(rows: readonly PartnerApplication[]): Record<ApplicationStatus | 'all', number> {
  const out = { all: rows.length, pending: 0, approved: 0, rejected: 0 };
  for (const r of rows) out[r.status] += 1;
  return out;
}

// ---------------------------------------------------------------- staff
export function mergeStaff(
  profiles: ReadonlyArray<{ id: string; full_name: string; email: string | null; status: StaffRow['status']; created_at: string }>,
  perms: ReadonlyArray<{ profile_id: string; module: string }>,
): StaffRow[] {
  const by = new Map<string, Set<string>>();
  for (const p of perms) (by.get(p.profile_id) ?? by.set(p.profile_id, new Set()).get(p.profile_id)!).add(p.module);
  return profiles.map((p) => ({ ...p, modules: STAFF_MODULES.filter((m) => by.get(p.id)?.has(m)) }));
}

// ---------------------------------------------------------------- clients
export interface ClientFilter { q: string; status: ClientStatus | 'all'; owner: 'all' | 'direct' | string; service: 'all' | string; inactiveOnly: boolean }
export const EMPTY_CLIENT_FILTER: ClientFilter = { q: '', status: 'all', owner: 'all', service: 'all', inactiveOnly: false };
export function filterClients(rows: readonly AdminClient[], f: ClientFilter): AdminClient[] {
  const q = f.q.trim().toLowerCase();
  const digits = normMobile(f.q) ?? f.q.replace(/\D/g, '');
  return rows.filter((c) => {
    if (f.status !== 'all' && c.status !== f.status) return false;
    if (f.owner === 'direct' && c.partner_id !== null) return false;
    if (f.owner !== 'all' && f.owner !== 'direct' && c.partner_id !== f.owner) return false;
    if (f.service !== 'all' && c.service_id !== f.service) return false;
    if (f.inactiveOnly && !c.is_inactive) return false;
    if (!q) return true;
    return [c.contact_person, c.business_name, c.email, c.city].some((v) => v?.toLowerCase().includes(q)) || (digits.length >= 4 && c.mobile_norm.includes(digits));
  });
}

// ---------------------------------------------------------------- follow-ups
export type FollowUpState = 'done' | 'cancelled' | 'upcoming' | 'due_today' | 'overdue' | 'escalated';
/** Accepts a jsonb setting (number or numeric string). null when absent/invalid, in which case nothing is labelled "escalated". */
export function parseHours(value: unknown): number | null {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}
export function followUpState(t: { status: 'pending' | 'done' | 'cancelled'; due_at: string }, now: Date, escalateAfterHours: number | null): FollowUpState {
  if (t.status !== 'pending') return t.status;
  const due = new Date(t.due_at).getTime();
  if (Number.isNaN(due)) return 'upcoming';
  if (due < now.getTime()) return escalateAfterHours !== null && now.getTime() - due >= escalateAfterHours * 3_600_000 ? 'escalated' : 'overdue';
  return istDateKey(t.due_at) === istDateKey(now) ? 'due_today' : 'upcoming';
}
export const FOLLOWUP_STATE_LABEL: Record<FollowUpState, string> = {
  done: 'Done', cancelled: 'Cancelled', upcoming: 'Upcoming', due_today: 'Due today', overdue: 'Overdue', escalated: 'Escalated',
};

// ---------------------------------------------------------------- follow-up lists
export type FollowUpFilter = 'open' | 'attention' | 'overdue' | 'escalated' | 'done' | 'all';
export const FOLLOWUP_FILTER_LABEL: Record<FollowUpFilter, string> = {
  open: 'Open', attention: 'Needs attention', overdue: 'Overdue', escalated: 'Escalated', done: 'Completed', all: 'All',
};
export function filterFollowUps<T extends { status: 'pending' | 'done' | 'cancelled'; due_at: string }>(rows: readonly T[], f: FollowUpFilter, now: Date, escalateAfterHours: number | null): T[] {
  return rows.filter((t) => {
    const s = followUpState(t, now, escalateAfterHours);
    switch (f) {
      case 'all': return true;
      case 'open': return t.status === 'pending';
      case 'attention': return s === 'overdue' || s === 'escalated';
      case 'overdue': return s === 'overdue' || s === 'escalated';
      case 'escalated': return s === 'escalated';
      case 'done': return t.status === 'done';
    }
  });
}

// ---------------------------------------------------------------- pipeline
/** Stages a staff member may set directly. Onboarding approval goes through rpc approve_onboarding (creates the service order), never a raw status write. */
export function adminMoveTargets(from: ClientStatus, order: readonly ClientStatus[]): ClientStatus[] {
  return order.filter((s) => s !== from && s !== 'onboarding_approved');
}
export const canApproveOnboarding = (s: ClientStatus) => !['onboarding_approved', 'onboarded', 'service_in_progress', 'service_completed', 'lost'].includes(s);

// ---------------------------------------------------------------- labels
export const partnerLabel = (p: { partner_code: string; profile: { full_name: string } | null } | null | undefined): string =>
  p ? `${p.profile?.full_name ?? 'Partner'} (${p.partner_code})` : 'Direct (no partner)';

export function submittedSummary(s: DuplicateFlagSubmitted): string {
  return [s?.contact_person, s?.business_name, s?.mobile].filter(Boolean).join(' · ') || 'No details recorded';
}
type DuplicateFlagSubmitted = { contact_person?: string; business_name?: string; mobile?: string; email?: string } | null;

/** Parses the optional agreed-fee box on approve-onboarding. '' -> null (no fee recorded); NaN when invalid. */
export const parseAgreedFee = (raw: string) => parseDecimal(raw);

/** Which modules changed between the saved set and the checkbox state (for the confirm text). */
export function diffModules(before: readonly string[], after: readonly string[]) {
  return { added: after.filter((m) => !before.includes(m)), removed: before.filter((m) => !after.includes(m)) };
}
