import { WA_STATUS_LABEL, WA_STATUS_TONE, type Tone } from './constants';
import { buildWaLink } from './whatsapp';
import { formatDateTime } from './format';
import type { Client, ConsentRecord, WhatsAppReminder } from './types';

export interface WaDisplay {
  /** Exactly the DB status, as a label. Never upgraded (opening wa.me is "WhatsApp opened", not "Sent"). */
  label: string;
  tone: Tone;
  /** Plain-language honesty note shown under the badge. */
  note: string | null;
  /** The reminder can still be opened / cancelled by the partner. */
  actionable: boolean;
}

export function waDisplay(r: Pick<WhatsAppReminder, 'status' | 'scheduled_for' | 'opened_at' | 'sent_at' | 'delivered_at' | 'failure_reason'>, now: Date): WaDisplay {
  const base = { label: WA_STATUS_LABEL[r.status] ?? r.status, tone: WA_STATUS_TONE[r.status] ?? 'neutral' };
  switch (r.status) {
    case 'scheduled': {
      const reached = new Date(r.scheduled_for).getTime() <= now.getTime();
      return { ...base, actionable: true, note: reached ? 'The scheduled time has arrived. You can open WhatsApp now.' : `Scheduled for ${formatDateTime(r.scheduled_for)}.` };
    }
    case 'due': return { ...base, actionable: true, note: 'Ready for you to send from your own WhatsApp.' };
    case 'opened': return { ...base, actionable: false, note: `You opened WhatsApp on ${formatDateTime(r.opened_at)}. Delivery is not tracked, so this does not confirm the message was sent.` };
    case 'sent': return { ...base, actionable: false, note: `Confirmed as sent by the WhatsApp provider on ${formatDateTime(r.sent_at)}.` };
    case 'delivered': return { ...base, actionable: false, note: `Confirmed as delivered by the WhatsApp provider on ${formatDateTime(r.delivered_at)}.` };
    case 'failed': return { ...base, actionable: false, note: r.failure_reason ? `Failed: ${r.failure_reason}` : 'The WhatsApp provider reported a failure.' };
    case 'cancelled': return { ...base, actionable: false, note: null };
    default: return { ...base, actionable: false, note: null };
  }
}

export type WaBlock = 'no_consent' | 'withdrawn' | 'no_number';
export interface WaEligibility { ok: boolean; block?: WaBlock; reason?: string; link?: (message: string) => string | null; number: string | null }

/** The number WhatsApp is sent to: the client's WhatsApp number when recorded, otherwise their mobile. */
export const waNumber = (c: Pick<Client, 'whatsapp' | 'mobile'>): string => c.whatsapp || c.mobile;

/** WhatsApp is offered ONLY when the latest consent record for the client is granted and the number can form a link. */
export function waEligibility(c: Pick<Client, 'whatsapp' | 'mobile'> | null | undefined, consent: Pick<ConsentRecord, 'granted'> | undefined): WaEligibility {
  if (!c) return { ok: false, block: 'no_number', reason: 'Client not found.', number: null };
  const number = waNumber(c);
  if (!consent) return { ok: false, block: 'no_consent', reason: 'No WhatsApp consent is recorded for this client.', number };
  if (!consent.granted) return { ok: false, block: 'withdrawn', reason: 'This client has withdrawn WhatsApp consent.', number };
  if (!buildWaLink(number, 'x')) return { ok: false, block: 'no_number', reason: 'There is no valid 10-digit WhatsApp number for this client.', number };
  return { ok: true, number, link: (m) => buildWaLink(number, m) };
}
