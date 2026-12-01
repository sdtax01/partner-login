import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { rpc, select, supabase } from '@/lib/api';
import { istDayEnd, istDayStart } from '@/lib/format';
import { ak } from '../api';
import type { ClientPick, DateSpan, InvoiceRow, LedgerEntry, PartnerPick, PaymentRow, PayoutItemRow, PayoutRow, ReportTab } from './types';

export const fk = {
  all: ['a', 'fin'] as const,
  invoices: ['a', 'fin', 'invoices'] as const,
  payments: ['a', 'fin', 'payments'] as const,
  entries: ['a', 'fin', 'entries'] as const,
  payouts: ['a', 'fin', 'payouts'] as const,
  items: (id: string) => ['a', 'fin', 'items', id] as const,
  clients: ['a', 'fin', 'clients'] as const,
  partners: ['a', 'fin', 'partners'] as const,
  report: (tab: string, span: DateSpan) => ['a', 'fin', 'report', tab, span.from, span.to] as const,
};

const PARTNER = 'partner:partners(id,partner_code,profile:profiles(full_name))';
const CLIENT = 'client:clients(id,contact_person,business_name)';

export const useInvoices = () => useQuery({ queryKey: fk.invoices, queryFn: () => select<InvoiceRow[]>(supabase.from('invoices').select(`*, ${CLIENT}`).order('created_at', { ascending: false }).limit(2000)) });
export const usePayments = () =>
  useQuery({
    queryKey: fk.payments, refetchInterval: 60_000,
    queryFn: () => select<PaymentRow[]>(supabase.from('payment_records').select('*, client:clients(id,contact_person,business_name,partner_id), invoice:invoices(invoice_no)').order('created_at', { ascending: false }).limit(2000)),
  });
export const useLedger = () => useQuery({ queryKey: fk.entries, queryFn: () => select<LedgerEntry[]>(supabase.from('commission_entries').select(`*, ${PARTNER}, ${CLIENT}`).order('created_at', { ascending: false }).limit(LEDGER_LIMIT)) });
export const LEDGER_LIMIT = 3000;
export const usePayouts = () => useQuery({ queryKey: fk.payouts, queryFn: () => select<PayoutRow[]>(supabase.from('partner_payouts').select(`*, ${PARTNER}`).order('created_at', { ascending: false }).limit(2000)) });
export const usePayoutItems = (id: string | null) =>
  useQuery({
    queryKey: fk.items(id ?? ''), enabled: !!id,
    queryFn: () => select<PayoutItemRow[]>(supabase.from('payout_items').select(`*, entry:commission_entries(kind,partner_share,${CLIENT})`).eq('payout_id', id!).order('id')),
  });
export const useClientPicks = () =>
  useQuery({ queryKey: fk.clients, staleTime: 60_000, queryFn: () => select<ClientPick[]>(supabase.from('clients').select('id,contact_person,business_name,partner_id,service_id').order('contact_person').limit(5000)) });
export const usePartnerPicks = () =>
  useQuery({ queryKey: fk.partners, staleTime: 60_000, queryFn: () => select<PartnerPick[]>(supabase.from('partners').select('id,partner_code,profile:profiles(full_name)').order('partner_code').limit(2000)) });

export const REPORT_LIMIT = 5000;
/** Real table queries for the Reports tab. Dates are IST day boundaries; date-typed columns compare as plain dates. */
export function useReport(tab: ReportTab, span: DateSpan, enabled: boolean) {
  return useQuery({
    queryKey: fk.report(tab, span), enabled,
    queryFn: async (): Promise<Array<Record<string, unknown>>> => {
      const lo = istDayStart(span.from).toISOString(); const hi = istDayEnd(span.to).toISOString();
      const t = (name: string, cols: string) => supabase.from(name).select(cols);
      switch (tab) {
        case 'partners': return select(t('partners', '*, profile:profiles(full_name,email,mobile)').gte('joined_at', lo).lte('joined_at', hi).order('joined_at', { ascending: false }).limit(REPORT_LIMIT));
        case 'clients': return select(t('clients', `*, ${PARTNER}, service:services(name)`).gte('created_at', lo).lte('created_at', hi).order('created_at', { ascending: false }).limit(REPORT_LIMIT));
        case 'collections': return select(t('payment_records', `*, ${CLIENT}, invoice:invoices(invoice_no)`).gte('payment_date', span.from).lte('payment_date', span.to).order('payment_date', { ascending: false }).limit(REPORT_LIMIT));
        case 'commissions': return select(t('commission_entries', `*, ${PARTNER}, ${CLIENT}`).gte('created_at', lo).lte('created_at', hi).order('created_at', { ascending: false }).limit(REPORT_LIMIT));
        case 'payouts': return select(t('partner_payouts', `*, ${PARTNER}`).gte('paid_on', span.from).lte('paid_on', span.to).order('paid_on', { ascending: false }).limit(REPORT_LIMIT));
      }
    },
  });
}

function useFinMutation<A, R = unknown>(fn: (a: A) => Promise<R>, invalidate: QueryKey[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => { invalidate.forEach((k) => void qc.invalidateQueries({ queryKey: k })); void qc.invalidateQueries({ queryKey: ak.dashboard }); },
  });
}
const MONEY: QueryKey[] = [fk.payments, fk.invoices, fk.entries, fk.payouts];

export const useCreateInvoice = () => useFinMutation((p: Record<string, unknown>) => rpc<string>('create_invoice', { p }), [fk.invoices]);
export const useRecordPayment = () => useFinMutation((p: Record<string, unknown>) => rpc<string>('record_payment', { p }), [fk.payments]);
/** Verifying triggers the commission engine on the server; the returned id is the new commission entry (null for a direct client). */
export const useVerifyPayment = () => useFinMutation((id: string) => rpc<string | null>('verify_payment', { p_payment: id }), MONEY);
export const useRejectPayment = () => useFinMutation((a: { id: string; reason: string }) => rpc<void>('reject_payment', { p_payment: a.id, p_reason: a.reason.trim() }), [fk.payments]);
export const useApproveCommissions = () => useFinMutation((ids: string[]) => rpc<number>('approve_commissions', { p_ids: ids }), [fk.entries]);
export const useResolveDispute = () => useFinMutation((a: { id: string; restore: boolean }) => rpc<void>('resolve_dispute', { p_id: a.id, p_restore: a.restore }), [fk.entries]);
export const useAdjustCommission = () =>
  useFinMutation((a: { partner: string; amount: number; reason: string; client: string | null }) => rpc<string>('adjust_commission', { p_partner: a.partner, p_amount: a.amount, p_reason: a.reason.trim(), p_client: a.client }), [fk.entries]);
export const useCreatePayout = () => useFinMutation((args: Record<string, unknown>) => rpc<string>('create_payout', args), MONEY);
