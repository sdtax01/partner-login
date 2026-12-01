import { formatInr, toNumber } from './format';
import type { PartnerAgreement } from './types';

export type AgreementPhase = 'active' | 'upcoming' | 'ended';

/** Compares plain 'YYYY-MM-DD' calendar dates (string order == date order). todayKey is the IST date. */
export function agreementPhase(a: Pick<PartnerAgreement, 'effective_from' | 'effective_to'>, todayKey: string): AgreementPhase {
  if (a.effective_from > todayKey) return 'upcoming';
  if (a.effective_to && a.effective_to < todayKey) return 'ended';
  return 'active';
}

/** The rate exactly as stored: "20%" or a fixed rupee amount. Empty string if the row has no value (never a guess). */
export function rateLabel(a: Pick<PartnerAgreement, 'share_type' | 'partner_pct' | 'fixed_amount'>): string {
  if (a.share_type === 'percent') return a.partner_pct === null ? '' : `${toNumber(a.partner_pct)}% of eligible revenue`;
  return a.fixed_amount === null ? '' : `${formatInr(a.fixed_amount)} fixed per eligible payment`;
}

export function groupAgreements<T extends Pick<PartnerAgreement, 'effective_from' | 'effective_to'>>(list: T[], todayKey: string): Record<AgreementPhase, T[]> {
  const out: Record<AgreementPhase, T[]> = { active: [], upcoming: [], ended: [] };
  for (const a of list) out[agreementPhase(a, todayKey)].push(a);
  return out;
}
