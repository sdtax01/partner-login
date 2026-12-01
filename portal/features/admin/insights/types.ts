/** Shapes returned by the analytics / BI / automation / comms RPCs and tables (see supabase migrations 0001, 0003, 0005, 0006, 0007). */

export interface LiveFeedItem { id: number; event_type: string; path: string | null; service_slug: string | null; occurred_at: string; anon_id: string; source_category: string; device_category: string }
export interface AnalyticsLive {
  live: boolean; as_of: string; timeout_minutes: number; active_sessions: number; active_visitors: number;
  active_pages: Array<{ path: string | null; sessions: number }>; feed: LiveFeedItem[];
}
export interface AnalyticsOverview {
  from: string; to: string; sessions: number; unique_visitors: number; new_visitors: number; returning_visitors: number; page_views: number;
  avg_session_seconds: number; avg_engaged_seconds: number; bounce_rate_pct: number; pages_per_session: number;
  visitors_today: number; visitors_7d: number; visitors_30d: number; whatsapp_clicks: number; enquiries: number;
}
export interface TrendPoint { day: string; page_views: number; sessions: number; visitors: number }
export interface ServiceStat { slug: string; label: string; views: number; unique_visitors: number; engaged_seconds: number; cta_clicks: number; enquiries: number; conversion_pct: number | null; prev_views: number; rank: number }
export interface SourceStat { source: string; visitors: number; sessions: number; page_views: number; enquiries: number; conversion_pct: number | null }
export interface DeviceStat { device: string; sessions: number }
export interface LandingStat { path: string | null; sessions: number; bounce_pct: number | null; enquiries: number }
export interface FunnelStep { step: string; count: number }
export interface AnalyticsFunnel { enquiry: FunnelStep[]; partner: FunnelStep[]; contact_clicks: number }
export interface JourneyStat { journey: string; sessions: number }
export interface InsightItem { key: string; text: string; sample_size: number; comparison: Record<string, unknown> | null; suggestion: string | null }
export interface AnalyticsInsights { insights: InsightItem[]; min_sample: number | null; note: string | null; period: { from: string; to: string } | null }

export interface BiService { name: string; website_views: number; leads: number; onboarded: number; eligible_revenue: number }
export interface BiOverview {
  services: BiService[];
  funnel: { website_enquiries: number; enquiries_converted: number; unconverted_enquiries: number };
  recruitment: { applications: number; approved: number; rejected: number };
  followup_effectiveness: { completed: number; completed_on_time: number; positive_outcomes: number };
  revenue_trend: Array<{ month: string; eligible: number; company_share: number; partner_share: number }>;
}

export interface AutomationRule {
  code: string; name: string; description: string | null; trigger_type: 'event' | 'schedule'; trigger_event: string | null; actions: unknown;
  enabled: boolean; interval_minutes: number | null; last_run_at: string | null; updated_at: string;
}
export type ExecStatus = 'running' | 'success' | 'failed' | 'skipped';
export interface AutomationExecution { id: number; rule_code: string; status: ExecStatus; attempts: number; detail: unknown; error: string | null; started_at: string; finished_at: string | null }
export const OUTBOX_STATUSES = ['queued', 'sending', 'sent', 'delivered', 'failed', 'dead'] as const;
export type OutboxStatus = (typeof OUTBOX_STATUSES)[number];
export interface OutboxRow { id: string; channel: 'email' | 'whatsapp'; recipient: string; template: string; status: OutboxStatus; attempts: number; max_attempts: number; last_error: string | null; created_at: string; sent_at: string | null }
export interface MessageTemplate { id: string; code: string; name: string; category: string; body: string; status: 'draft' | 'approved' | 'disabled'; approved_at: string | null; updated_at: string }
export const WA_STATUSES = ['scheduled', 'due', 'opened', 'sent', 'delivered', 'failed', 'cancelled'] as const;
export type WaStatus = (typeof WA_STATUSES)[number];
export interface WaReminder {
  id: string; channel: 'click_to_chat' | 'api'; status: WaStatus; scheduled_for: string; opened_at: string | null; sent_at: string | null; delivered_at: string | null;
  failure_reason: string | null; attempts: number; client: { contact_person: string } | null;
}

export type SupportStatus = 'open' | 'in_progress' | 'closed';
export interface SupportRequest {
  id: string; partner_id: string; subject: string; message: string; status: SupportStatus; admin_reply: string | null; replied_at: string | null; created_at: string;
  partner: { partner_code: string | null; profile: { full_name: string } | null } | null;
}
export interface AnnouncementRow { id: string; title: string; body: string; created_at: string }
export interface FeedbackRow {
  id: string; rating: number; comment: string | null; category: 'positive' | 'suggestion' | 'complaint'; status: 'new' | 'pending_response' | 'resolved';
  admin_response: string | null; responded_at: string | null; created_at: string;
  client: { contact_person: string; business_name: string | null } | null; service: { name: string } | null;
}

export interface SettingRow { key: string; value: unknown; description: string | null; updated_at: string }
export interface AuditRow { id: number; occurred_at: string; actor_id: string | null; actor_role: string | null; action: string; table_name: string; record_id: string | null; old_data: unknown; new_data: unknown }
