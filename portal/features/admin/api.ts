import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { rpc, select, supabase } from '@/lib/api';
import { readEnv, resolveFunctionsUrl } from '@/lib/env';
import { useAuth } from '@/auth/context';
import type { ClientStatus, FollowUpOutcome } from '@/lib/types';
import { invokeFunction } from './functions';
import { accountPayload, agreementArgs, mergeStaff, parseHours, servicePayload, type AgreementInput, type NewAccountInput, type ServiceInput } from './logic';
import type {
  AdminAgreement, AdminClient, AdminDashboard, AdminFollowUp, AdminService, ApproveResult, ClientActivity, DuplicateAction, DuplicateFlag,
  OwnershipHistory, PartnerApplication, PartnerRow, StaffRow,
} from './types';
import type { Client } from '@/lib/types';

/** Every admin query key starts with 'a' so realtime and mutations can invalidate by group. */
export const ak = {
  all: ['a'] as const,
  self: (id: string | undefined) => ['a', 'self', id] as const,
  dashboard: ['a', 'dashboard'] as const,
  applications: ['a', 'applications'] as const,
  partners: ['a', 'partners'] as const,
  partnerClients: (id: string) => ['a', 'partners', 'clients', id] as const,
  agreements: (id: string) => ['a', 'partners', 'agreements', id] as const,
  staff: ['a', 'staff'] as const,
  clients: ['a', 'clients'] as const,
  activities: (id: string) => ['a', 'clients', 'activities', id] as const,
  ownership: (id: string) => ['a', 'clients', 'ownership', id] as const,
  duplicates: ['a', 'duplicates'] as const,
  followups: ['a', 'followups'] as const,
  settings: ['a', 'settings'] as const,
  services: ['a', 'services'] as const,
};

const PARTNER_EMBED = 'partner:partners(id,partner_code,profile:profiles(full_name))';

export const useAdminDashboard = () => useQuery({ queryKey: ak.dashboard, refetchInterval: 60_000, queryFn: () => rpc<AdminDashboard>('admin_dashboard') });

export const useApplications = () =>
  useQuery({ queryKey: ak.applications, queryFn: () => select<PartnerApplication[]>(supabase.from('partner_applications').select('*').order('created_at', { ascending: false }).limit(1000)) });

export const usePartners = () =>
  useQuery({
    queryKey: ak.partners,
    queryFn: () => select<PartnerRow[]>(supabase.from('partners').select('*, profile:profiles(full_name,email,mobile,status)').order('joined_at', { ascending: false }).limit(1000)),
  });

export const usePartnerClients = (partnerId: string | null) =>
  useQuery({
    queryKey: ak.partnerClients(partnerId ?? ''), enabled: !!partnerId,
    queryFn: () => select<Client[]>(supabase.from('clients').select('*').eq('partner_id', partnerId!).order('created_at', { ascending: false }).limit(500)),
  });

export const usePartnerAgreements = (partnerId: string | null) =>
  useQuery({
    queryKey: ak.agreements(partnerId ?? ''), enabled: !!partnerId,
    queryFn: () => select<AdminAgreement[]>(supabase.from('partner_agreements').select('*, service:services(name)').eq('partner_id', partnerId!).order('effective_from', { ascending: false })),
  });

export const useStaff = (enabled: boolean) =>
  useQuery({
    queryKey: ak.staff, enabled,
    queryFn: async (): Promise<StaffRow[]> => {
      const [profiles, perms] = await Promise.all([
        select<Array<{ id: string; full_name: string; email: string | null; status: StaffRow['status']; created_at: string }>>(
          supabase.from('profiles').select('id,full_name,email,status,created_at').eq('role', 'staff').order('created_at', { ascending: false }).limit(500)),
        select<Array<{ profile_id: string; module: string }>>(supabase.from('staff_permissions').select('profile_id,module').limit(5000)),
      ]);
      return mergeStaff(profiles, perms);
    },
  });

export const useAdminServices = () =>
  useQuery({ queryKey: ak.services, queryFn: () => select<AdminService[]>(supabase.from('services').select('*').order('sort_order').order('name')) });

export const useAdminClients = () =>
  useQuery({
    queryKey: ak.clients,
    queryFn: () => select<AdminClient[]>(supabase.from('clients').select(`*, ${PARTNER_EMBED}, service:services(name)`).order('created_at', { ascending: false }).limit(3000)),
  });

export const useClientActivities = (id: string | null) =>
  useQuery({
    queryKey: ak.activities(id ?? ''), enabled: !!id,
    queryFn: () => select<ClientActivity[]>(supabase.from('client_activities').select('*').eq('client_id', id!).order('created_at', { ascending: false }).limit(100)),
  });

export const useClientOwnership = (id: string | null) =>
  useQuery({
    queryKey: ak.ownership(id ?? ''), enabled: !!id,
    queryFn: () => select<OwnershipHistory[]>(supabase.from('client_ownership_history').select('*').eq('client_id', id!).order('changed_at', { ascending: false }).limit(50)),
  });

export const useDuplicates = () =>
  useQuery({
    queryKey: ak.duplicates,
    queryFn: () => select<DuplicateFlag[]>(supabase.from('duplicate_flags')
      .select('*, attempted:partners!attempted_partner(id,partner_code,profile:profiles(full_name)), existing:clients!existing_client_id(id,contact_person,business_name,mobile,partner_id,status)')
      .order('created_at', { ascending: false }).limit(500)),
  });

export const useAdminFollowUps = () =>
  useQuery({
    queryKey: ak.followups, refetchInterval: 60_000,
    queryFn: () => select<AdminFollowUp[]>(supabase.from('follow_up_tasks').select(`*, client:clients(id,contact_person,business_name,mobile,whatsapp), ${PARTNER_EMBED}`).order('due_at', { ascending: true }).limit(2000)),
  });

/** admin_settings.escalate_after_hours; null when unreadable or unset so nothing is mislabelled as escalated. */
export const useEscalateHours = () =>
  useQuery({
    queryKey: ak.settings, staleTime: 10 * 60_000,
    queryFn: async () => {
      const row = await select<{ value: unknown } | null>(supabase.from('admin_settings').select('value').eq('key', 'escalate_after_hours').maybeSingle());
      return parseHours(row?.value);
    },
  });

/** Own staff permissions (RLS lets a user read only their own rows). */
export function useOwnModules(enabled: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ak.self(user?.id), enabled: enabled && !!user, staleTime: 60_000,
    queryFn: async () => (await select<Array<{ module: string }>>(supabase.from('staff_permissions').select('module').eq('profile_id', user!.id))).map((r) => r.module),
  });
}

// ------------------------------------------------------------------ mutations
function useAdminMutation<A, R = unknown>(fn: (a: A) => Promise<R>, invalidate: QueryKey[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => { invalidate.forEach((k) => void qc.invalidateQueries({ queryKey: k })); void qc.invalidateQueries({ queryKey: ak.dashboard }); },
  });
}

async function callEdge<T>(name: string, body: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  return invokeFunction<T>(name, body, { base: resolveFunctionsUrl(), token: data.session?.access_token ?? null, anonKey: readEnv().config?.anonKey ?? '' });
}

export const useApproveApplication = () => useAdminMutation((a: { id: string; note?: string }) => callEdge<ApproveResult>('approve-application', { application_id: a.id, ...(a.note?.trim() ? { note: a.note.trim() } : {}) }), [ak.applications, ak.partners]);
export const useRejectApplication = () => useAdminMutation((a: { id: string; note: string }) => rpc<void>('reject_application', { p_application: a.id, p_note: a.note.trim() }), [ak.applications]);
export const useCreateAccount = () => useAdminMutation((i: NewAccountInput) => callEdge<{ ok: boolean; id: string }>('create-account', accountPayload(i)), [ak.partners, ak.staff]);
export const useSetPartnerStatus = () => useAdminMutation((a: { id: string; status: 'active' | 'suspended'; reason?: string }) => rpc<void>('set_partner_status', { p_partner: a.id, p_status: a.status, p_reason: a.reason?.trim() || null }), [ak.partners]);
export const useSetAccountStatus = () => useAdminMutation((a: { id: string; status: 'active' | 'suspended' }) => rpc<void>('set_account_status', { p_profile: a.id, p_status: a.status }), [ak.staff]);
export const useSetStaffModules = () => useAdminMutation((a: { id: string; modules: string[] }) => rpc<void>('set_staff_modules', { p_staff: a.id, p_modules: a.modules }), [ak.staff]);
export const useCreateAgreement = (partnerId: string) => useAdminMutation((i: AgreementInput) => rpc<string>('create_agreement', agreementArgs(partnerId, i)), [ak.agreements(partnerId)]);
export const useReassignClient = () => useAdminMutation((a: { client: string; to: string | null; reason: string }) => rpc<void>('reassign_client', { p_client: a.client, p_to_partner: a.to, p_reason: a.reason.trim() }), [ak.clients, ak.partners, ak.followups]);
export const useResolveDuplicate = () => useAdminMutation((a: { flag: string; action: DuplicateAction; note?: string }) => rpc<void>('resolve_duplicate', { p_flag: a.flag, p_action: a.action, p_note: a.note?.trim() || null }), [ak.duplicates, ak.clients]);
export const useApproveOnboarding = () => useAdminMutation((a: { client: string; fee: number | null }) => rpc<string>('approve_onboarding', { p_client: a.client, p_agreed_fee: a.fee }), [ak.clients]);
export const useMoveClientStatus = () => useAdminMutation((a: { id: string; status: ClientStatus }) => select<unknown>(supabase.from('clients').update({ status: a.status }).eq('id', a.id).select('id').single()), [ak.clients]);
export const useCompleteFollowUp = () =>
  useAdminMutation((a: { id: string; outcome: FollowUpOutcome; notes?: string }) => rpc<unknown>('complete_follow_up', { p_task: a.id, p_outcome: a.outcome, p_notes: a.notes?.trim() || null }), [ak.followups, ak.clients]);
export const useSaveService = () =>
  useAdminMutation((a: { mode: 'create' | 'edit'; id?: string; input: ServiceInput }) => {
    const row = servicePayload(a.input, a.mode);
    return a.mode === 'create'
      ? select<unknown>(supabase.from('services').insert(row).select('id').single())
      : select<unknown>(supabase.from('services').update(row).eq('id', a.id!).select('id').single());
  }, [ak.services]);
export const useToggleService = () => useAdminMutation((a: { id: string; active: boolean }) => select<unknown>(supabase.from('services').update({ is_active: a.active }).eq('id', a.id).select('id').single()), [ak.services]);
