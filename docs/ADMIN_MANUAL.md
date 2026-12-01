# Admin manual

Sign in at `https://partners.shreedigitax.com/login`. Super admins see every module; staff see only the modules granted to them (the menu hides the rest and the database refuses anything else).

## Day-to-day
- **Overview** – counts from live data: pending applications, active partners, clients by stage, overdue follow-ups, duplicates awaiting review.
- **Applications** – open an application, **Approve** (super admin; creates the partner login and sends the approval email) or **Reject** with a reason. Staff with the *applications* module can view and reject but not approve.
- **Partner Network** – suspend/activate (reason required; you cannot suspend yourself), open a partner to see clients and agreements, **New agreement** to set rates (percentage or fixed, per service or all services, effective date). Rates already used by a commission can never be edited; a new agreement only affects later payments. Add staff / partner accounts and set staff modules here (super admin).
- **CRM Clients / Lead Pipeline** – all clients; change status, **reassign** (reason recorded in ownership history), resolve **duplicate flags** (dismiss / reassign / keep existing owner), approve onboarding.
- **Follow-ups** – everything overdue or escalated; complete with an outcome.
- **Service Catalogue** – add/edit/deactivate services. Prices are optional; commission is never taken from here unless you set a default % — agreements decide.
- **Revenue & Collections** – create invoices, record payments (unverified), then **Verify**. Verification is what creates the commission. Reject a payment with a reason if it did not arrive. Refunds create reversing commission entries automatically.
- **Commissions & Payouts** – approve commissions, resolve partner disputes, post adjustments (reason required, super admin), record a **payout with the bank UTR** (super admin). A commission is "paid" only after a payout is recorded.
- **Reports & Exports** – partners, clients, collections, commissions, payouts for a date range → CSV / Excel.
- **Live Website Analytics / Business Intelligence** – real visits only (after consent). If nothing shows, either nobody has accepted analytics yet or `apiBase` is not configured. Insights appear only when the sample is large enough and always show the sample size.
- **Automation Centre** – switch rules on/off, change intervals, **Run now**, view executions and retry failures (max 3), outbox status (queued/sent/failed/dead), message templates, WhatsApp reminders (honest states).
- **Inbox & Announcements** – notifications, partner support requests (reply/close), client feedback responses, announcements to all active partners (super admin; cannot be recalled).
- **Settings** (super admin) – session timeout, reminder timings, inactivity days, analytics retention, allowed origins, etc.
- **Audit Logs** (super admin) – who changed what and when; export CSV. Sensitive fields are masked.

## Rules to remember
- No income is guaranteed to partners; agreements prevail over any website illustration.
- Never share the service-role key or the CRON secret. Rotate them in Supabase if exposed.
- Email/WhatsApp automations only run when switched on and provider credentials exist; failures are shown, never hidden.
