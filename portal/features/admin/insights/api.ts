import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { rpc, select, supabase } from '@/lib/api';
import { useAuth } from '@/auth/context';
import { ak } from '../api';
import { auditBounds, AUDIT_LIMIT, chunk, type AuditFilters, type Bounds } from './logic';
import {
  OUTBOX_STATUSES, WA_STATUSES, type AnalyticsLive, type AnnouncementRow, type AuditRow, type AutomationExecution, type AutomationRule, type BiOverview, type ExecStatus, type FeedbackRow,
  type MessageTemplate, type OutboxRow, type OutboxStatus, type SettingRow, type SupportRequest, type SupportStatus, type WaReminder, type WaStatus,
} from './types';

/** All keys start with ['a'] so the admin shell's invalidations also reach them. */
export const ik = {
  live: ['a', 'ins', 'live'] as const,
  an: (name: string, b: Bounds | null, extra?: string) => ['a', 'ins', 'an', name, b?.from ?? '', b?.to ?? '', extra ?? ''] as const,
  bi: (b: Bounds | null) => ['a', 'ins', 'bi', b?.from ?? '', b?.to ?? ''] as const,
  rules: ['a', 'ins', 'rules'] as const,
  execs: (s: string) => ['a', 'ins', 'execs', s] as const,
  outbox: ['a', 'ins', 'outbox'] as const,
  templates: ['a', 'ins', 'templates'] as const,
  wa: ['a', 'ins', 'wa'] as const,
  support: ['a', 'ins', 'support'] as const,
  feedback: ['a', 'ins', 'feedback'] as const,
  announcements: ['a', 'ins', 'announcements'] as const,
  settings: ['a', 'ins', 'settings'] as const,
  audit: (f: AuditFilters) => ['a', 'ins', 'audit', f.actor, f.table, f.action, f.range.from, f.range.to] as const,
  auditActors: ['a', 'ins', 'audit-actors'] as const,
};

/* ------------------------------------------------------------------ analytics (permission: analytics) */
/** Polled every 15s (paused while the tab is hidden). analytics tables are not readable by staff directly, so realtime row events are not available; polling is the live mechanism. */
export const useAnalyticsLive = () => useQuery({ queryKey: ik.live, refetchInterval: 15_000, staleTime: 5_000, queryFn: () => rpc<AnalyticsLive>('analytics_live') });

export function useAnalytics<T>(name: string, b: Bounds | null, opts: { enabled?: boolean; args?: Record<string, unknown>; extra?: string } = {}) {
  return useQuery({
    queryKey: ik.an(name, b, opts.extra), enabled: !!b && (opts.enabled ?? true), staleTime: 30_000,
    queryFn: () => rpc<T>(`analytics_${name}`, { p_from: b!.from, p_to: b!.to, ...opts.args }),
  });
}

/** Business intelligence: bi_overview requires BOTH the analytics and reports modules. */
export const useBi = (b: Bounds | null, enabled = true) =>
  useQuery({ queryKey: ik.bi(b), enabled: !!b && enabled, staleTime: 30_000, queryFn: () => rpc<BiOverview>('bi_overview', { p_from: b!.from, p_to: b!.to }) });

/* ------------------------------------------------------------------ automation (permission: automation) */
export const useRules = () =>
  useQuery({ queryKey: ik.rules, refetchInterval: 60_000, queryFn: () => select<AutomationRule[]>(supabase.from('automation_rules').select('*').order('code')) });

export const useExecutions = (status: ExecStatus | 'all') =>
  useQuery({
    queryKey: ik.execs(status), refetchInterval: 30_000,
    queryFn: () => {
      let q = supabase.from('automation_executions').select('id,rule_code,status,attempts,detail,error,started_at,finished_at').order('started_at', { ascending: false }).limit(200);
      if (status !== 'all') q = q.eq('status', status);
      return select<AutomationExecution[]>(q);
    },
  });

async function countBy(table: string, statuses: readonly string[]): Promise<Record<string, number>> {
  const out = await Promise.all(statuses.map(async (s) => {
    const { count, error } = await supabase.from(table).select('id', { count: 'exact', head: true }).eq('status', s);
    if (error) throw error;
    return [s, count ?? 0] as const;
  }));
  return Object.fromEntries(out);
}

export const useOutbox = () =>
  useQuery({
    queryKey: ik.outbox, refetchInterval: 30_000,
    queryFn: async () => {
      const [counts, rows] = await Promise.all([
        countBy('outbox', OUTBOX_STATUSES),
        select<OutboxRow[]>(supabase.from('outbox').select('id,channel,recipient,template,status,attempts,max_attempts,last_error,created_at,sent_at').order('created_at', { ascending: false }).limit(100)),
      ]);
      return { counts: counts as Record<OutboxStatus, number>, rows };
    },
  });

export const useTemplates = () =>
  useQuery({ queryKey: ik.templates, queryFn: () => select<MessageTemplate[]>(supabase.from('message_templates').select('id,code,name,category,body,status,approved_at,updated_at').order('name')) });

export const useWhatsApp = () =>
  useQuery({
    queryKey: ik.wa, refetchInterval: 60_000,
    queryFn: async () => {
      const [counts, rows] = await Promise.all([
        countBy('whatsapp_reminders', WA_STATUSES),
        select<WaReminder[]>(supabase.from('whatsapp_reminders')
          .select('id,channel,status,scheduled_for,opened_at,sent_at,delivered_at,failure_reason,attempts,client:clients(contact_person)').order('scheduled_for', { ascending: false }).limit(100)),
      ]);
      return { counts: counts as Record<WaStatus, number>, rows };
    },
  });

function useInsMutation<A, R = unknown>(fn: (a: A) => Promise<R>, invalidate: QueryKey[]) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => invalidate.forEach((k) => void qc.invalidateQueries({ queryKey: k })) });
}

export const useSetRule = () =>
  useInsMutation((a: { code: string; enabled: boolean; interval?: number | null }) => rpc<void>('set_rule_enabled', { p_code: a.code, p_enabled: a.enabled, p_interval: a.interval ?? null }), [ik.rules]);
export const useRunNow = () => useInsMutation((code: string) => rpc<unknown>('run_automation_now', { p_code: code }), [ik.rules, ['a', 'ins', 'execs'], ik.outbox]);
export const useRetryExecution = () => useInsMutation((id: number) => rpc<unknown>('retry_execution', { p_id: id }), [['a', 'ins', 'execs'], ik.rules]);

/* ------------------------------------------------------------------ announcements, support, feedback */
export const useAnnouncements = () =>
  useQuery({ queryKey: ik.announcements, queryFn: () => select<AnnouncementRow[]>(supabase.from('announcements').select('id,title,body,created_at').order('created_at', { ascending: false }).limit(50)) });
export const useSendAnnouncement = () => useInsMutation((a: { title: string; body: string }) => rpc<string>('send_announcement', { p_title: a.title.trim(), p_body: a.body.trim() }), [ik.announcements]);

export const useSupportRequests = (enabled: boolean) =>
  useQuery({
    queryKey: ik.support, enabled, refetchInterval: 60_000,
    queryFn: () => select<SupportRequest[]>(supabase.from('support_requests')
      .select('id,partner_id,subject,message,status,admin_reply,replied_at,created_at,partner:partners(partner_code,profile:profiles(full_name))').order('created_at', { ascending: false }).limit(300)),
  });
export function useReplySupport() {
  const { user } = useAuth();
  return useInsMutation((a: { id: string; reply: string; status: SupportStatus }) =>
    select<unknown>(supabase.from('support_requests').update({ admin_reply: a.reply.trim(), status: a.status, replied_by: user?.id ?? null, replied_at: new Date().toISOString() }).eq('id', a.id).select('id').single()), [ik.support]);
}
export const useSetSupportStatus = () =>
  useInsMutation((a: { id: string; status: SupportStatus }) => select<unknown>(supabase.from('support_requests').update({ status: a.status }).eq('id', a.id).select('id').single()), [ik.support]);

export const useFeedbackInbox = (enabled: boolean) =>
  useQuery({
    queryKey: ik.feedback, enabled, refetchInterval: 60_000,
    queryFn: () => select<FeedbackRow[]>(supabase.from('client_feedback')
      .select('id,rating,comment,category,status,admin_response,responded_at,created_at,client:clients(contact_person,business_name),service:services(name)').order('created_at', { ascending: false }).limit(300)),
  });
export const useRespondFeedback = () =>
  useInsMutation((a: { id: string; response: string; resolve: boolean }) => rpc<void>('respond_to_feedback', { p_feedback: a.id, p_response: a.response.trim(), p_resolve: a.resolve }), [ik.feedback]);

/* ------------------------------------------------------------------ settings & audit (super admin) */
export const useSettings = () =>
  useQuery({ queryKey: ik.settings, queryFn: () => select<SettingRow[]>(supabase.from('admin_settings').select('key,value,description,updated_at').order('key')) });
export const useSaveSetting = () =>
  useInsMutation((a: { key: string; value: unknown }) => select<unknown>(supabase.from('admin_settings').update({ value: a.value }).eq('key', a.key).select('key').single()), [ik.settings, ak.settings]);

export const useAuditActors = () =>
  useQuery({
    queryKey: ik.auditActors, staleTime: 5 * 60_000,
    queryFn: () => select<Array<{ id: string; full_name: string; role: string }>>(supabase.from('profiles').select('id,full_name,role').in('role', ['staff', 'super_admin']).order('full_name').limit(500)),
  });

export interface AuditResult { rows: AuditRow[]; names: Record<string, string>; truncated: boolean }
export const useAuditLogs = (f: AuditFilters, enabled: boolean) =>
  useQuery({
    queryKey: ik.audit(f), enabled,
    queryFn: async (): Promise<AuditResult> => {
      const bounds = auditBounds(f.range);
      let q = supabase.from('audit_logs').select('*').order('occurred_at', { ascending: false }).order('id', { ascending: false }).limit(AUDIT_LIMIT);
      if (f.actor) q = q.eq('actor_id', f.actor);
      if (f.table.trim()) q = q.eq('table_name', f.table.trim());
      if (f.action === 'OTHER') q = q.not('action', 'in', '(INSERT,UPDATE,DELETE)'); else if (f.action) q = q.eq('action', f.action);
      if (bounds.from) q = q.gte('occurred_at', bounds.from);
      if (bounds.to) q = q.lt('occurred_at', bounds.to);
      const rows = await select<AuditRow[]>(q);
      const ids = [...new Set(rows.map((r) => r.actor_id).filter((x): x is string => !!x))];
      const named = await Promise.all(chunk(ids, 40).map((c) => select<Array<{ id: string; full_name: string }>>(supabase.from('profiles').select('id,full_name').in('id', c))));
      return { rows, names: Object.fromEntries(named.flat().map((p) => [p.id, p.full_name])), truncated: rows.length >= AUDIT_LIMIT };
    },
  });
