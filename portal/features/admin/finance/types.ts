import type { CommissionEntry } from '@/lib/types';

export type PartnerRef = { id: string; partner_code: string; profile: { full_name: string } | null } | null;
export type ClientRef = { id: string; contact_person: string; business_name: string | null } | null;

export interface InvoiceRow {
  id: string; invoice_no: string; client_id: string; service_id: string | null;
  gross_fee: number; discount_amount: number; net_amount: number; gst_amount: number; total_amount: number;
  status: 'issued' | 'cancelled'; issued_on: string; notes: string | null; created_at: string;
  client: ClientRef;
}

export type PaymentStatus = 'pending_verification' | 'verified' | 'rejected';
export interface PaymentRow {
  id: string; client_id: string; invoice_id: string | null; kind: 'payment' | 'refund'; original_payment_id: string | null;
  gross_amount: number; gst_amount: number; other_exclusions: number; eligible_amount: number;
  payment_date: string; method: string | null; reference: string | null; status: PaymentStatus;
  verified_at: string | null; notes: string | null; created_at: string;
  client: (NonNullable<ClientRef> & { partner_id: string | null }) | null;
  invoice: { invoice_no: string } | null;
}

export interface LedgerEntry extends Omit<CommissionEntry, 'client' | 'service'> {
  partner: PartnerRef;
  client: ClientRef;
}

export interface PayoutRow {
  id: string; payout_code: string; partner_id: string; amount: number; offset_amount: number; utr: string;
  paid_on: string; method: string; notes: string | null; created_at: string;
  partner: PartnerRef;
}
export interface PayoutItemRow {
  id: number; payout_id: string; entry_id: string; amount: number;
  entry: { kind: 'commission' | 'reversal' | 'adjustment'; partner_share: number; client: ClientRef } | null;
}

export interface ClientPick { id: string; contact_person: string; business_name: string | null; partner_id: string | null; service_id: string | null }
export interface PartnerPick { id: string; partner_code: string; profile: { full_name: string } | null }

export interface DateSpan { from: string; to: string }
export type ReportTab = 'partners' | 'clients' | 'collections' | 'commissions' | 'payouts';
