import type { ClientStatus, CommissionStatus, FollowUpOutcome, WhatsAppStatus, FollowUpKind, ActivityKind } from './types';

export const COMPANY = {
  name: 'Shree Digitax Solutions',
  phoneDisplay: '+91 70308 27708',
  phoneDigits: '917030827708',
  email: 'accounts@shreedigitax.com',
} as const;

export const TAGLINE = "Together for Your Clients' Growth – Grow Together, Earn Together.";
export const AGREEMENT_DISCLAIMER =
  'Actual percentage, eligible revenue base and commission conditions are governed by your signed partner agreement. Illustrative figures are not a guarantee of income.';

export type Tone = 'neutral' | 'navy' | 'gold' | 'success' | 'warning' | 'danger' | 'info';

export const CLIENT_STATUS_ORDER: ClientStatus[] = [
  'new_lead', 'contact_attempted', 'discussion', 'negotiation', 'awaiting_documents', 'awaiting_confirmation',
  'onboarding_approved', 'onboarded', 'service_in_progress', 'service_completed', 'lost', 'on_hold',
];
export const CLIENT_STATUS_LABEL: Record<ClientStatus, string> = {
  new_lead: 'New Lead', contact_attempted: 'Contact Attempted', discussion: 'Discussion', negotiation: 'Negotiation',
  awaiting_documents: 'Awaiting Documents', awaiting_confirmation: 'Awaiting Confirmation', onboarding_approved: 'Onboarding Approved',
  onboarded: 'Onboarded', service_in_progress: 'Service In Progress', service_completed: 'Service Completed', lost: 'Lost', on_hold: 'On Hold',
};
export const CLIENT_STATUS_TONE: Record<ClientStatus, Tone> = {
  new_lead: 'info', contact_attempted: 'neutral', discussion: 'navy', negotiation: 'gold', awaiting_documents: 'warning',
  awaiting_confirmation: 'warning', onboarding_approved: 'success', onboarded: 'success', service_in_progress: 'success',
  service_completed: 'success', lost: 'danger', on_hold: 'neutral',
};

export const COMMISSION_STATUS_LABEL: Record<CommissionStatus, string> = {
  pending_verification: 'Pending Verification', approved: 'Approved', payable: 'Payable', partially_paid: 'Partially Paid',
  paid: 'Paid', reversed: 'Reversed / Adjusted', disputed: 'Disputed', not_yet_eligible: 'Not Yet Eligible',
};
export const COMMISSION_STATUS_TONE: Record<CommissionStatus, Tone> = {
  pending_verification: 'warning', approved: 'info', payable: 'gold', partially_paid: 'gold', paid: 'success',
  reversed: 'neutral', disputed: 'danger', not_yet_eligible: 'neutral',
};

export const OUTCOME_LABEL: Record<FollowUpOutcome, string> = {
  interested: 'Interested', not_interested: 'Not interested', callback_requested: 'Callback requested', documents_pending: 'Documents pending',
  pricing_discussion: 'Pricing discussion', confirmed: 'Confirmed', no_response: 'No response', not_reachable: 'Not reachable',
};
export const OUTCOMES = Object.keys(OUTCOME_LABEL) as FollowUpOutcome[];
export const FOLLOWUP_KIND_LABEL: Record<FollowUpKind, string> = { call: 'Call', meeting: 'Meeting', whatsapp: 'WhatsApp', other: 'Other' };

export const WA_STATUS_LABEL: Record<WhatsAppStatus, string> = {
  scheduled: 'Scheduled', due: 'Due', opened: 'WhatsApp opened', sent: 'Sent', delivered: 'Delivered', failed: 'Failed', cancelled: 'Cancelled',
};
export const WA_STATUS_TONE: Record<WhatsAppStatus, Tone> = {
  scheduled: 'info', due: 'warning', opened: 'gold', sent: 'success', delivered: 'success', failed: 'danger', cancelled: 'neutral',
};

export const ACTIVITY_LABEL: Record<ActivityKind, string> = {
  created: 'Lead created', status_change: 'Status change', note: 'Note', call: 'Call', meeting: 'Meeting', whatsapp: 'WhatsApp',
  follow_up: 'Follow-up', ownership: 'Ownership', onboarding: 'Onboarding', payment: 'Payment', feedback: 'Feedback', system: 'System',
};

export const LEAD_SOURCES = ['Personal network', 'Referral', 'Social media', 'Walk-in', 'Existing client', 'Event', 'Other'];
