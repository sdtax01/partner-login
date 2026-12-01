import { COMMISSION_STATUS_LABEL } from './constants';
import { toNumber } from './format';
import type { CommissionEntry, CommissionStatus } from './types';

/** Mirrors public.dispute_commission(): entries that are paid, already disputed or reversed cannot be disputed. */
export const UNDISPUTABLE: CommissionStatus[] = ['paid', 'disputed', 'reversed'];
export const canDispute = (e: Pick<CommissionEntry, 'status'>): boolean => !UNDISPUTABLE.includes(e.status);

export interface CommissionFilter { status: string; service: string; q: string }

export function filterCommissions(list: CommissionEntry[], f: CommissionFilter): CommissionEntry[] {
  const needle = f.q.trim().toLowerCase();
  return list.filter((e) => {
    if (f.status && e.status !== f.status) return false;
    if (f.service && (e.service_id ?? '') !== f.service) return false;
    if (!needle) return true;
    return [e.client?.contact_person, e.client?.business_name, e.service?.name, COMMISSION_STATUS_LABEL[e.status]].some((x) => x?.toLowerCase().includes(needle));
  });
}

/** Sums API amounts in paise so floating point never leaks a stray 0.01. Used only to total the rows on screen. */
export function sumAmounts(values: Array<number | string | null | undefined>): number {
  return values.reduce<number>((acc, v) => acc + Math.round(toNumber(v) * 100), 0) / 100;
}

export function totalsFor(list: CommissionEntry[]): { eligible: number; share: number; paid: number } {
  return { eligible: sumAmounts(list.map((e) => e.eligible_amount)), share: sumAmounts(list.map((e) => e.partner_share)), paid: sumAmounts(list.map((e) => e.paid_amount)) };
}

/** "20%" for percentage agreements (the snapshot stored on the entry), "Fixed" for fixed, blank when the DB has none. */
export function basisLabel(e: Pick<CommissionEntry, 'share_type' | 'pct_snapshot'>): string {
  if (e.share_type === 'percent') return e.pct_snapshot === null ? '' : `${toNumber(e.pct_snapshot)}%`;
  return e.share_type === 'fixed' ? 'Fixed' : '';
}

export const KIND_LABEL: Record<CommissionEntry['kind'], string> = { commission: 'Commission', reversal: 'Reversal', adjustment: 'Adjustment' };
