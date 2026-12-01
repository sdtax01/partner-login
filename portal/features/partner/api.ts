import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { rpc, select, supabase } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useToast } from '@/components/ui/Toast';
import { usePartner } from './PartnerContext';
import { useAuth } from '@/auth/context';
import type {
  Announcement, Client, ClientActivity, ClientFeedback, ClientStatus, CommissionEntry, CommissionStatementData, CompleteFollowUpResult,
  ConsentRecord, CreateLeadInput, CreateLeadResult, FollowUpKind, FollowUpOutcome, FollowUpTask, MessageTemplate, PartnerAgreement,
  PartnerDashboard, Service, SupportRequest, WhatsAppReminder,
} from '@/lib/types';

/** Every partner query key starts with 'p' so realtime / mutations can invalidate by group. */
export const pk = {
  all: ['p'] as const,
  dashboard: ['p', 'dashboard'] as const,
  services: ['p', 'services'] as const,
  clients: ['p', 'clients'] as const,
  activities: (id: string) => ['p', 'clients', 'activities', id] as const,
  followups: ['p', 'followups'] as const,
  templates: ['p', 'templates'] as const,
  wa: ['p', 'wa'] as const,
  consent: ['p', 'consent'] as const,
  feedback: ['p', 'feedback'] as const,
  commissions: ['p', 'commissions'] as const,
  agreements: ['p', 'agreements'] as const,
  statement: (from: string, to: string) => ['p', 'statement', from, to] as const,
  support: ['p', 'support'] as const,
  announcements: ['p', 'announcements'] as const,
};

const CLIENT_EMBED = 'client:clients(id,contact_person,business_name,mobile,whatsapp)';

export const useDashboard = () => useQuery({ queryKey: pk.dashboard, queryFn: () => rpc<PartnerDashboard>('partner_dashboard') });

export const useServices = () =>
  useQuery({ queryKey: pk.services, staleTime: 5 * 60_000, queryFn: () => select<Service[]>(supabase.from('services').select('*').eq('is_active', true).order('sort_order')) });

export function useClients() {
  const p = usePartner();
  return useQuery({ queryKey: pk.clients, queryFn: () => select<Client[]>(supabase.from('clients').select('*').eq('partner_id', p.id).order('created_at', { ascending: false }).limit(2000)) });
}

export function useActivities(clientId: string | null) {
  return useQuery({
    queryKey: pk.activities(clientId ?? ''), enabled: !!clientId,
    queryFn: () => select<ClientActivity[]>(supabase.from('client_activities').select('*').eq('client_id', clientId!).order('created_at', { ascending: false }).limit(100)),
  });
}

export function useFollowUps() {
  const p = usePartner();
  return useQuery({
    queryKey: pk.followups, refetchInterval: 60_000,
    queryFn: () => select<FollowUpTask[]>(supabase.from('follow_up_tasks').select(`*, ${CLIENT_EMBED}`).eq('partner_id', p.id).order('due_at', { ascending: true }).limit(1000)),
  });
}

export const useTemplates = () =>
  useQuery({ queryKey: pk.templates, staleTime: 5 * 60_000, queryFn: () => select<MessageTemplate[]>(supabase.from('message_templates').select('*').eq('status', 'approved').order('name')) });

export function useWhatsApp() {
  const p = usePartner();
  return useQuery({
    queryKey: pk.wa, refetchInterval: 60_000,
    queryFn: () => select<WhatsAppReminder[]>(supabase.from('whatsapp_reminders').select(`*, ${CLIENT_EMBED}`).eq('partner_id', p.id).order('scheduled_for', { ascending: false }).limit(500)),
  });
}

/** Latest WhatsApp consent decision per client, computed from the consent ledger rows the DB returns (no inference beyond "latest wins"). */
export function useWhatsAppConsent() {
  return useQuery({
    queryKey: pk.consent,
    queryFn: async () => {
      const rows = await select<ConsentRecord[]>(supabase.from('consent_records').select('*').eq('subject_type', 'client').eq('channel', 'whatsapp').order('created_at', { ascending: false }).order('id', { ascending: false }).limit(2000));
      return latestConsent(rows);
    },
  });
}
export function latestConsent(rows: ConsentRecord[]): Record<string, ConsentRecord> {
  const out: Record<string, ConsentRecord> = {};
  for (const r of rows) {
    if (!r.subject_id) continue;
    const cur = out[r.subject_id];
    if (!cur || r.created_at > cur.created_at || (r.created_at === cur.created_at && r.id > cur.id)) out[r.subject_id] = r;
  }
  return out;
}

export function useFeedback() {
  return useQuery({
    queryKey: pk.feedback,
    queryFn: () => select<ClientFeedback[]>(supabase.from('client_feedback').select('*, client:clients(contact_person,business_name), service:services(name)').order('created_at', { ascending: false }).limit(500)),
  });
}

export function useCommissions() {
  const p = usePartner();
  return useQuery({
    queryKey: pk.commissions,
    queryFn: () => select<CommissionEntry[]>(supabase.from('commission_entries').select('*, client:clients(contact_person,business_name), service:services(name)').eq('partner_id', p.id).order('created_at', { ascending: false }).limit(1000)),
  });
}

export function useAgreements() {
  const p = usePartner();
  return useQuery({
    queryKey: pk.agreements,
    queryFn: () => select<PartnerAgreement[]>(supabase.from('partner_agreements').select('*, service:services(name)').eq('partner_id', p.id).order('effective_from', { ascending: false })),
  });
}

export const useAnnouncements = () =>
  useQuery({ queryKey: pk.announcements, queryFn: () => select<Announcement[]>(supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(20)) });

export function useSupportRequests() {
  const p = usePartner();
  return useQuery({ queryKey: pk.support, queryFn: () => select<SupportRequest[]>(supabase.from('support_requests').select('*').eq('partner_id', p.id).order('created_at', { ascending: false }).limit(100)) });
}

/** Statement is fetched on demand (explicit button), straight from commission_statement(). */
export function fetchStatement(from: string, to: string) {
  return rpc<CommissionStatementData>('commission_statement', { p_partner: null, p_from: from, p_to: to });
}

/* ------------------------------------------------------------------ mutations */
function useAction<V, R>(fn: (v: V) => Promise<R>, opts: { success?: string | ((r: R) => string | null); invalidate?: readonly (readonly unknown[])[] } = {}) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: fn,
    onSuccess: (r) => {
      const msg = typeof opts.success === 'function' ? opts.success(r) : opts.success;
      if (msg) toast.success(msg);
      invalidateAll(qc, opts.invalidate);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
}
function invalidateAll(qc: QueryClient, keys: readonly (readonly unknown[])[] = [pk.all]) {
  keys.forEach((k) => void qc.invalidateQueries({ queryKey: k }));
}

export const useCreateLead = () => useAction((input: CreateLeadInput) => rpc<CreateLeadResult>('create_lead', { p: input }), { invalidate: [pk.clients, pk.dashboard, pk.followups] });

export function useUpdateClient() {
  return useAction((v: { id: string; patch: Record<string, string | number | null> }) =>
    select<Client[]>(supabase.from('clients').update(v.patch).eq('id', v.id).select()).then((rows) => {
      if (!rows.length) throw Object.assign(new Error('not allowed'), { code: '42501' });
      return rows[0]!;
    }), { success: 'Client details saved.', invalidate: [pk.clients, pk.dashboard] });
}

/** Status moves; optimistic UI is handled by the caller (kanban) so it can roll back. */
export function useMoveClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; status: ClientStatus }) =>
      select<Client[]>(supabase.from('clients').update({ status: v.status }).eq('id', v.id).select()).then((rows) => {
        if (!rows.length) throw Object.assign(new Error('not allowed'), { code: '42501' });
        return rows[0]!;
      }),
    onSettled: () => { invalidateAll(qc, [pk.clients, pk.dashboard]); },
  });
}

export function useAddActivity() {
  const { user } = useAuth();
  return useAction((v: { client_id: string; kind: 'note' | 'call' | 'meeting'; summary: string }) =>
    select<null>(supabase.from('client_activities').insert({ client_id: v.client_id, actor_id: user!.id, kind: v.kind, summary: v.summary })),
  { success: 'Saved to the activity history.', invalidate: [pk.clients] });
}

export function useCreateFollowUp() {
  const p = usePartner();
  const { user } = useAuth();
  return useAction((v: { client_id: string; kind: FollowUpKind; title: string | null; due_at: string; notes: string | null }) =>
    select<null>(supabase.from('follow_up_tasks').insert({ ...v, partner_id: p.id, created_by: user!.id })),
  { success: 'Follow-up scheduled.', invalidate: [pk.followups, pk.dashboard, pk.clients] });
}

export const useCompleteFollowUp = () =>
  useAction((v: { task: string; outcome: FollowUpOutcome; notes?: string; nextDue?: string | null }) =>
    rpc<CompleteFollowUpResult>('complete_follow_up', { p_task: v.task, p_outcome: v.outcome, p_notes: v.notes || null, p_next_due: v.nextDue || null, p_next_kind: 'call' }),
  { success: 'Follow-up completed.' });

export const useRescheduleFollowUp = () =>
  useAction((v: { id: string; due_at: string }) => select<null>(supabase.from('follow_up_tasks').update({ due_at: v.due_at }).eq('id', v.id)), { success: 'Follow-up rescheduled.', invalidate: [pk.followups, pk.dashboard, pk.clients] });

export const useCancelFollowUp = () =>
  useAction((id: string) => select<null>(supabase.from('follow_up_tasks').update({ status: 'cancelled' }).eq('id', id)), { success: 'Follow-up cancelled.', invalidate: [pk.followups, pk.dashboard, pk.clients] });

export const useScheduleWhatsApp = () =>
  useAction((v: { client: string; template: string | null; body: string; when: string }) => rpc<string>('schedule_whatsapp', { p_client: v.client, p_template: v.template, p_body: v.body, p_when: v.when }),
    { success: 'WhatsApp reminder scheduled.', invalidate: [pk.wa, pk.clients] });

export const useMarkWhatsAppOpened = () => useAction((id: string) => rpc<null>('mark_whatsapp_opened', { p_id: id }), { invalidate: [pk.wa, pk.clients] });
export const useCancelWhatsApp = () => useAction((id: string) => rpc<null>('cancel_whatsapp', { p_id: id }), { success: 'Reminder cancelled.', invalidate: [pk.wa] });

export const useRecordConsent = () =>
  useAction((v: { client: string; granted: boolean; note: string }) => rpc<null>('record_consent', { p_client: v.client, p_channel: 'whatsapp', p_granted: v.granted, p_source: 'partner_portal', p_evidence: v.note || null }),
    { success: 'WhatsApp consent recorded.', invalidate: [pk.consent, pk.clients] });

export const useAddFeedback = () =>
  useAction((v: { client: string; service: string | null; rating: number; comment: string; category: string | null }) =>
    rpc<string>('add_feedback', { p_client: v.client, p_service: v.service, p_rating: v.rating, p_comment: v.comment || null, p_category: v.category }),
  { success: 'Feedback recorded.', invalidate: [pk.feedback, pk.clients] });

export const useDisputeCommission = () =>
  useAction((v: { id: string; reason: string }) => rpc<null>('dispute_commission', { p_id: v.id, p_reason: v.reason }), { success: 'Dispute raised. Shree Digitax has been notified.', invalidate: [pk.commissions, pk.dashboard] });

export function useUpdateProfile() {
  const { user, refreshProfile } = useAuth();
  return useAction((v: { full_name: string; mobile: string }) =>
    select<unknown[]>(supabase.from('profiles').update(v).eq('id', user!.id).select()).then(async (rows) => {
      if (!rows.length) throw Object.assign(new Error('not allowed'), { code: '42501' });
      await refreshProfile();
    }), { success: 'Profile updated.' });
}

export function useCreateSupport() {
  const p = usePartner();
  return useAction((v: { subject: string; message: string }) => select<null>(supabase.from('support_requests').insert({ partner_id: p.id, subject: v.subject, message: v.message })), { success: 'Support request sent.', invalidate: [pk.support] });
}
