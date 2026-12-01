/**
 * Hand-written types mirroring docs/DB_CONTRACT.md and supabase/migrations/*.sql.
 * The database is the source of truth: these types describe what it RETURNS. The UI never derives money or permissions.
 */

export type Role = 'super_admin' | 'staff' | 'partner';
export type AccountStatus = 'active' | 'suspended';

export interface Profile {
  id: string;
  role: Role;
  full_name: string;
  mobile: string | null;
  email: string | null;
  status: AccountStatus;
  created_at: string;
  updated_at: string;
}

export interface Partner {
  id: string;
  profile_id: string;
  application_id: string | null;
  partner_code: string;
  city: string | null;
  status: AccountStatus;
  joined_at: string;
  updated_at: string;
}

export interface Service {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string | null;
  base_price: number | null;
  is_active: boolean;
  sort_order: number;
}

export type ClientStatus =
  | 'new_lead' | 'contact_attempted' | 'discussion' | 'negotiation' | 'awaiting_documents' | 'awaiting_confirmation'
  | 'onboarding_approved' | 'onboarded' | 'service_in_progress' | 'service_completed' | 'lost' | 'on_hold';

export interface Client {
  id: string;
  business_name: string | null;
  contact_person: string;
  mobile: string;
  mobile_norm: string;
  whatsapp: string | null;
  email: string | null;
  city: string | null;
  business_category: string | null;
  service_id: string | null;
  est_value: number | null;
  lead_source: string | null;
  first_contact_date: string;
  partner_id: string | null;
  status: ClientStatus;
  next_follow_up_at: string | null;
  notes: string | null;
  is_inactive: boolean;
  created_at: string;
  updated_at: string;
}

export type ActivityKind =
  | 'created' | 'status_change' | 'note' | 'call' | 'meeting' | 'whatsapp' | 'follow_up' | 'ownership'
  | 'onboarding' | 'payment' | 'feedback' | 'system';

export interface ClientActivity {
  id: number;
  client_id: string;
  actor_id: string | null;
  kind: ActivityKind;
  summary: string;
  data: Record<string, unknown> | null;
  created_at: string;
}

export interface OwnershipHistory {
  id: number;
  client_id: string;
  from_partner: string | null;
  to_partner: string | null;
  reason: string | null;
  changed_at: string;
}

export type CreateLeadResult =
  | { status: 'created'; client_id: string }
  | { status: 'duplicate'; same_owner: true; client_id: string }
  | { status: 'duplicate'; same_owner: false };

export interface CreateLeadInput {
  business_name?: string;
  contact_person: string;
  mobile: string;
  whatsapp?: string;
  email?: string;
  city?: string;
  business_category?: string;
  service_id?: string;
  est_value?: string | number;
  lead_source?: string;
  first_contact_date?: string;
  notes?: string;
}

export type FollowUpKind = 'call' | 'meeting' | 'whatsapp' | 'other';
export type FollowUpStatus = 'pending' | 'done' | 'cancelled';
export type FollowUpOutcome =
  | 'interested' | 'not_interested' | 'callback_requested' | 'documents_pending'
  | 'pricing_discussion' | 'confirmed' | 'no_response' | 'not_reachable';

export interface FollowUpTask {
  id: string;
  client_id: string;
  partner_id: string | null;
  kind: FollowUpKind;
  title: string | null;
  due_at: string;
  status: FollowUpStatus;
  outcome: FollowUpOutcome | null;
  notes: string | null;
  completed_at: string | null;
  source: string;
  created_at: string;
  client?: Pick<Client, 'id' | 'contact_person' | 'business_name' | 'mobile' | 'whatsapp'> | null;
}

export interface CompleteFollowUpResult { ok: true; client_status: ClientStatus; next_task_id: string | null }

export type FeedbackCategory = 'positive' | 'suggestion' | 'complaint';
export type FeedbackStatus = 'new' | 'pending_response' | 'resolved';
export interface ClientFeedback {
  id: string;
  client_id: string;
  partner_id: string | null;
  service_id: string | null;
  rating: number;
  comment: string | null;
  category: FeedbackCategory;
  status: FeedbackStatus;
  admin_response: string | null;
  responded_at: string | null;
  created_at: string;
  client?: Pick<Client, 'contact_person' | 'business_name'> | null;
  service?: Pick<Service, 'name'> | null;
}

export type CommissionStatus =
  | 'not_yet_eligible' | 'pending_verification' | 'approved' | 'payable' | 'partially_paid' | 'paid' | 'reversed' | 'disputed';
export interface CommissionEntry {
  id: string;
  kind: 'commission' | 'reversal' | 'adjustment';
  payment_id: string | null;
  original_entry_id: string | null;
  partner_id: string;
  client_id: string | null;
  service_id: string | null;
  agreement_id: string | null;
  share_type: 'percent' | 'fixed' | null;
  pct_snapshot: number | null;
  eligible_amount: number;
  company_share: number;
  partner_share: number;
  paid_amount: number;
  status: CommissionStatus;
  payable_from: string | null;
  dispute_reason: string | null;
  reason: string | null;
  created_at: string;
  client?: Pick<Client, 'contact_person' | 'business_name'> | null;
  service?: Pick<Service, 'name'> | null;
}

export interface PartnerAgreement {
  id: string;
  partner_id: string;
  service_id: string | null;
  share_type: 'percent' | 'fixed';
  partner_pct: number | null;
  fixed_amount: number | null;
  effective_from: string;
  effective_to: string | null;
  eligibility_conditions: string | null;
  deductions: Array<{ label?: string; type?: string }> | null;
  special_terms: string | null;
  created_at: string;
  service?: Pick<Service, 'name'> | null;
}

export interface PartnerDashboard {
  total_clients_engaged: number;
  clients_in_negotiation: number;
  clients_onboarded: number;
  pending_client_responses: number;
  lost: number;
  followups_due_today: number;
  followups_overdue: number;
  eligible_revenue: number;
  commission_earned: number;
  commission_pending_approval: number;
  commission_approved: number;
  commission_payable: number;
  commission_disputed: number;
  reversals_unsettled: number;
  commission_paid: number;
  outstanding_amount: number;
  monthly_earnings: Array<{ month: string; amount: number }>;
  service_earnings: Array<{ service: string; amount: number }>;
  unread_notifications: number;
}

export interface StatementEntry {
  id: string;
  date: string;
  kind: CommissionEntry['kind'];
  client: string | null;
  service: string | null;
  invoice_no: string | null;
  eligible_amount: number;
  pct_snapshot: number | null;
  share_type: 'percent' | 'fixed' | null;
  partner_share: number;
  paid_amount: number;
  status: CommissionStatus;
}
export interface StatementPayout { payout_code: string; amount: number; offset_amount: number; utr: string; paid_on: string }
export interface CommissionStatementData {
  partner_id: string;
  from: string;
  to: string;
  generated_at: string;
  entries: StatementEntry[];
  payouts: StatementPayout[];
  totals: { eligible: number; partner_share: number; paid: number };
}

export interface MessageTemplate { id: string; code: string; name: string; category: string; body: string; status: 'draft' | 'approved' | 'disabled' }

export type WhatsAppStatus = 'scheduled' | 'due' | 'opened' | 'sent' | 'delivered' | 'failed' | 'cancelled';
export interface WhatsAppReminder {
  id: string;
  client_id: string;
  partner_id: string | null;
  template_id: string | null;
  message_body: string;
  channel: 'click_to_chat' | 'api';
  scheduled_for: string;
  status: WhatsAppStatus;
  opened_at: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  failure_reason: string | null;
  created_at: string;
  client?: Pick<Client, 'id' | 'contact_person' | 'business_name' | 'mobile' | 'whatsapp'> | null;
}

export interface ConsentRecord {
  id: number;
  subject_id: string | null;
  channel: string;
  granted: boolean;
  source: string | null;
  evidence: string | null;
  created_at: string;
}

export interface AppNotification {
  id: string;
  recipient_id: string;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

export interface Announcement { id: string; title: string; body: string; created_at: string }

export interface SupportRequest {
  id: string;
  partner_id: string;
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'closed';
  admin_reply: string | null;
  replied_at: string | null;
  created_at: string;
}
