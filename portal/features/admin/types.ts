import type { AccountStatus, Client, ClientActivity, FollowUpTask, OwnershipHistory, Profile, Service } from '@/lib/types';

/** Row shapes returned by the admin queries. The database is the source of truth; nothing here is derived or defaulted. */

export type ApplicationStatus = 'pending' | 'approved' | 'rejected';
export interface PartnerApplication {
  id: string;
  application_code: string;
  full_name: string;
  mobile: string;
  mobile_norm: string;
  email: string;
  city: string;
  professional_background: string | null;
  occupation: string | null;
  business_experience: string | null;
  expected_capacity: string | null;
  motivation: string | null;
  preferred_comm: 'whatsapp' | 'phone' | 'email' | null;
  terms_accepted: boolean;
  privacy_accepted: boolean;
  terms_version: string;
  status: ApplicationStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
}

export interface PartnerRow {
  id: string;
  profile_id: string;
  application_id: string | null;
  partner_code: string;
  city: string | null;
  status: AccountStatus;
  joined_at: string;
  suspended_reason: string | null;
  updated_at: string;
  profile: Pick<Profile, 'full_name' | 'email' | 'mobile' | 'status'> | null;
}

export interface StaffRow {
  id: string;
  full_name: string;
  email: string | null;
  status: AccountStatus;
  created_at: string;
  modules: string[];
}

export interface AdminAgreement {
  id: string;
  partner_id: string;
  service_id: string | null;
  share_type: 'percent' | 'fixed';
  partner_pct: number | null;
  fixed_amount: number | null;
  effective_from: string;
  effective_to: string | null;
  eligibility_conditions: string | null;
  special_terms: string | null;
  created_at: string;
  service: Pick<Service, 'name'> | null;
}

export type AdminService = Service & { default_partner_pct: number | null; created_at: string; updated_at: string };

export interface PartnerRef { id: string; partner_code: string; profile: { full_name: string } | null }

export type AdminClient = Client & {
  partner: PartnerRef | null;
  service: Pick<Service, 'name'> | null;
};

export type DuplicateAction = 'dismissed' | 'reassigned' | 'kept_existing_owner';
export interface DuplicateFlag {
  id: string;
  attempted_partner: string | null;
  existing_client_id: string;
  matched_on: string;
  submitted: { contact_person?: string; business_name?: string; mobile?: string; email?: string } | null;
  status: 'open' | DuplicateAction;
  resolution_note: string | null;
  resolved_at: string | null;
  created_at: string;
  attempted: PartnerRef | null;
  existing: Pick<Client, 'id' | 'contact_person' | 'business_name' | 'mobile' | 'partner_id' | 'status'> | null;
}

export type AdminFollowUp = Omit<FollowUpTask, 'client'> & {
  client: Pick<Client, 'id' | 'contact_person' | 'business_name' | 'mobile' | 'whatsapp'> | null;
  partner: PartnerRef | null;
};

export type { ClientActivity, OwnershipHistory };

export interface AdminDashboard {
  partners: { total: number; active: number; suspended: number; pending_registrations: number };
  top_partners: Array<{ partner_id: string; full_name: string; partner_code: string; eligible_revenue: number; clients: number }>;
  crm: {
    total_clients_engaged: number; negotiation: number; onboarded: number; lost: number;
    conversion_ratio_pct: number; open_duplicates: number; inactive_leads: number;
  };
  followups: { due_today: number; overdue: number };
  /** Present only when the caller may see finance (commissions or collections). */
  financial?: {
    eligible_revenue: number; company_share: number; partner_commission: number; pending_commission: number;
    approved_commission: number; outstanding_payouts: number; commission_paid: number; payments_awaiting_verification: number;
  };
  /** Present only when the caller may see analytics. */
  website?: {
    live_visitors: number; active_sessions: number; visitors_today: number; total_page_views: number;
    whatsapp_clicks_30d: number; enquiries_30d: number; new_website_enquiries: number;
  };
  automation: { failed_executions: number; outbox_dead: number; outbox_pending: number };
}

export interface ApproveResult { ok: boolean; already?: boolean; partner_id?: string | null }
