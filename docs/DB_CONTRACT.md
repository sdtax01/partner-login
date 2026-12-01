# Database contract (generated from the migrated schema)

Browser/app code talks to Supabase ONLY through (a) RLS-protected tables with the grants below and (b) these RPC functions. Money, ownership, approval and automation writes are RPC-only.

## RPC functions callable by logged-in users (`supabase.rpc(name, args)`)
```
add_feedback(p_client uuid, p_service uuid, p_rating integer, p_comment text, p_category text DEFAULT NULL::text) -> uuid
adjust_commission(p_partner uuid, p_amount numeric, p_reason text, p_client uuid DEFAULT NULL::uuid) -> uuid
admin_dashboard() -> jsonb
analytics_devices(p_from timestamp with time zone, p_to timestamp with time zone) -> jsonb
analytics_funnel(p_from timestamp with time zone, p_to timestamp with time zone) -> jsonb
analytics_insights(p_from timestamp with time zone, p_to timestamp with time zone) -> jsonb
analytics_journeys(p_from timestamp with time zone, p_to timestamp with time zone, p_limit integer DEFAULT 12) -> jsonb
analytics_landing_pages(p_from timestamp with time zone, p_to timestamp with time zone, p_limit integer DEFAULT 15) -> jsonb
analytics_live() -> jsonb
analytics_overview(p_from timestamp with time zone, p_to timestamp with time zone) -> jsonb
analytics_services(p_from timestamp with time zone, p_to timestamp with time zone) -> jsonb
analytics_sources(p_from timestamp with time zone, p_to timestamp with time zone) -> jsonb
analytics_trend(p_from timestamp with time zone, p_to timestamp with time zone) -> jsonb
approve_commissions(p_ids uuid[]) -> integer
approve_onboarding(p_client uuid, p_agreed_fee numeric DEFAULT NULL::numeric) -> uuid
bi_overview(p_from timestamp with time zone, p_to timestamp with time zone) -> jsonb
cancel_whatsapp(p_id uuid) -> void
commission_statement(p_partner uuid, p_from date, p_to date) -> jsonb
complete_follow_up(p_task uuid, p_outcome text, p_notes text DEFAULT NULL::text, p_next_due timestamp with time zone DEFAULT NULL::timestamp with time zone, p_next_kind text DEFAULT 'call'::text) -> jsonb
convert_enquiry(p_enquiry uuid, p_partner uuid DEFAULT NULL::uuid) -> jsonb
create_agreement(p_partner uuid, p_service uuid, p_share_type text, p_pct numeric, p_fixed numeric, p_from date, p_conditions text DEFAULT NULL::text, p_special text DEFAULT NULL::text) -> uuid
create_invoice(p jsonb) -> uuid
create_lead(p jsonb) -> jsonb
create_payout(p_partner uuid, p_amount numeric, p_utr text, p_paid_on date, p_notes text DEFAULT NULL::text) -> uuid
dispute_commission(p_id uuid, p_reason text) -> void
mark_whatsapp_opened(p_id uuid) -> void
partner_dashboard(p_partner uuid DEFAULT NULL::uuid) -> jsonb
reassign_client(p_client uuid, p_to_partner uuid, p_reason text) -> void
record_consent(p_client uuid, p_channel text, p_granted boolean, p_source text DEFAULT NULL::text, p_evidence text DEFAULT NULL::text) -> void
record_payment(p jsonb) -> uuid
reject_application(p_application uuid, p_note text) -> void
reject_payment(p_payment uuid, p_reason text) -> void
resolve_dispute(p_id uuid, p_restore boolean DEFAULT true) -> void
resolve_duplicate(p_flag uuid, p_action text, p_note text DEFAULT NULL::text) -> void
respond_to_feedback(p_feedback uuid, p_response text, p_resolve boolean DEFAULT true) -> void
retry_execution(p_id bigint) -> jsonb
run_automation_now(p_code text) -> jsonb
schedule_whatsapp(p_client uuid, p_template uuid, p_body text, p_when timestamp with time zone) -> uuid
send_announcement(p_title text, p_body text) -> uuid
set_account_status(p_profile uuid, p_status text) -> void
set_partner_status(p_partner uuid, p_status text, p_reason text DEFAULT NULL::text) -> void
set_rule_enabled(p_code text, p_enabled boolean, p_interval integer DEFAULT NULL::integer) -> void
set_staff_modules(p_staff uuid, p_modules text[]) -> void
verify_payment(p_payment uuid) -> uuid
```

## Service-role-only functions (Edge Functions only; never from the browser)
```
application_status(p_code text, p_mobile text)
bootstrap_first_admin(p_user uuid, p_name text, p_email text)
create_partner_account(p_user uuid, p_admin uuid, p_name text, p_mobile text, p_email text, p_city text)
create_staff_account(p_user uuid, p_admin uuid, p_name text, p_email text, p_modules text[])
finalize_partner_approval(p_application uuid, p_user uuid, p_admin uuid, p_note text DEFAULT NULL::text)
ingest_analytics(p jsonb)
notify_support_request()
outbox_claim(p_limit integer DEFAULT 20)
outbox_result(p_id uuid, p_ok boolean, p_provider_id text DEFAULT NULL::text, p_error text DEFAULT NULL::text)
rate_limit_check(p_key text, p_max integer, p_window_seconds integer)
run_scheduled_jobs()
submit_partner_application(p jsonb)
submit_website_enquiry(p jsonb)
whatsapp_provider_update(p_id uuid, p_status text, p_provider_id text DEFAULT NULL::text, p_error text DEFAULT NULL::text)
```

## Tables readable by the app (RLS decides which rows; INSERT/UPDATE shown only where granted)
```
admin_settings: SELECT
analytics_daily_summaries: SELECT
analytics_events: SELECT
analytics_sessions: SELECT
announcements: SELECT
audit_logs: SELECT
automation_executions: SELECT
automation_rules: SELECT
client_activities: SELECT
client_feedback: SELECT
client_ownership_history: SELECT
clients: SELECT
commission_entries: SELECT
consent_records: SELECT
duplicate_flags: SELECT
follow_up_tasks: SELECT
invoices: SELECT
message_templates: INSERT,SELECT
notifications: DELETE,SELECT
outbox: SELECT
partner_agreements: SELECT
partner_applications: SELECT
partner_payouts: SELECT
partners: SELECT
payment_records: SELECT
payout_items: SELECT
profiles: SELECT
service_orders: INSERT,SELECT
services: INSERT,SELECT,UPDATE
staff_permissions: DELETE,INSERT,SELECT,UPDATE
support_requests: SELECT
website_enquiries: SELECT
website_services: INSERT,SELECT,UPDATE
whatsapp_reminders: SELECT
```
