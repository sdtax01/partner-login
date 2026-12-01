# Architecture

```
Browser ── shreedigitax.com (static HTML/CSS/JS, GSAP)
   │   forms + consent-based tracker ──► Supabase Edge Functions (apply, application-status, enquiry, track)
   │
Browser ── partners.shreedigitax.com (Vite + React SPA: /partner/*, /admin/*)
   │   supabase-js with the user's JWT (anon key + RLS) ──► PostgREST / RPC / Realtime
   │   admin-only actions needing the service role ──► Edge Functions (approve-application, create-account)
   ▼
Supabase Postgres  — RLS on every table, SECURITY DEFINER RPCs that re-check the caller's role,
                      commission engine, automation engine, analytics, audit log, pg_cron
Cron ──► process-outbox (email), scheduler (fallback), whatsapp-webhook (provider callbacks only)
```

## Key decisions
- **Business rules live in SQL, not in the browser.** The browser cannot write commission amounts, verify its own payments or change ownership; RPCs re-check the role. The 331-check SQL suite impersonates roles to prove this.
- **Static SPA instead of a server framework.** No server to run or patch; security comes from RLS. Edge Functions are a thin service-role layer used only where the service key is unavoidable (creating auth users, public unauthenticated endpoints, provider callbacks).
- **Roles:** `super_admin`, `staff` (module grants in `staff_permissions`: applications, crm, followups, services, collections, commissions, analytics, reports, automation, support), `partner`. Suspension (`profiles.status`) is read by every helper, so a suspended user loses access immediately.
- **Commission engine (SQL):** one commission per verified payment; rate snapshot from the agreement effective on the payment date; GST and exclusions removed first; partial payments proportional; refunds create negative reversal entries using the original snapshot; calculation columns immutable; overlapping agreements impossible (exclusion constraint); payouts are admin-only, FIFO, UTR unique, reversals netted. No commission arises from unverified payments.
- **Rates are data.** The 65/35 split on the public page is a marketing illustration defined once in `site/tools/build_partner.py`; real percentages come from `partner_agreements` / `services.default_partner_pct`.
- **Automation:** rules in a table (toggle/interval from the Admin Portal), idempotent executions (unique rule+key), retries (max 3), outbox with back-off and dead-letter + admin alert.
- **WhatsApp honesty:** states scheduled → due → opened (staff/partner opened wa.me) → sent/delivered/failed. `sent`/`delivered` can only be set by a signed provider callback; click-to-chat never claims delivery. Consent is an append-only ledger.
- **Analytics:** first-party, opt-in, anonymous random ids, no IP/UA/fingerprint, no form values; DNT/GPC respected; insights gated by a minimum sample with a comparison period; raw events pruned by retention setting.
- **Audit:** append-only `audit_logs` via triggers on sensitive tables; viewable only by super admins.
