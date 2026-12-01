# What is verified, what is not, and what you must do

## Verified here (commands actually run)
- SQL: 331 checks pass on PostgreSQL 16 (migrations 0001–0010; roles, RLS, commission math, payouts, automation, analytics, privacy). Rollback script tested on a scratch database.
- Edge Functions: 24+ unit tests of the pure logic (`cd supabase/functions && npm test`).
- Portal: `tsc`, `eslint --max-warnings 0`, 141 unit tests, production build all pass. Login page rendered and checked at 390 px and 1280 px.
- Public site: recruitment page, nav, forms and consent banner exercised in a browser (mocked API) at 390 / 1000 / 1280 px; no horizontal overflow.

## NOT verified (needs a real environment)
- Running against a live Supabase project (PostgREST, Auth, Realtime, pg_cron) — the SQL is tested on plain Postgres with a Supabase shim.
- Deno runtime of the Edge Function entrypoints (`index.ts`, `runtime.ts`), real Resend delivery, real Meta WhatsApp callbacks.
- Authenticated portal screens in a browser (partner and admin pages are type-checked, linted and unit-tested, but have not been clicked through against real data; 390 px / keyboard behaviour of those pages is unverified). Do the smoke tests in DEPLOYMENT §6 and expect small fixes.
- Hosting, DNS and email domain setup.

## Your manual steps / decisions
- Supabase project, secrets, first super admin, cron schedule (DEPLOYMENT §1–2).
- Legal review of `privacy-policy.html` and `partnership-terms.html`; partner agreement document.
- Sending domain verification for email. WhatsApp Cloud API is optional and not wired for sending; click-to-chat is the default.
- Decide commission rates per partner in Admin > Partner Network (nothing is pre-set except the illustrative 65/35 text).

## Known limitations
- Automated WhatsApp sending is not implemented (rows would be failed honestly); only provider status callbacks and click-to-chat are supported.
- Commission status `not_yet_eligible` exists in the schema but is unused (the hold-days setting defaults to 0).
- Partner/admin lists load up to 1,000–3,000 rows per query; very large datasets need server-side pagination.
- Staff module set is fixed (10 modules).

## Security hardening (added in the final pass)
- `react-router-dom` upgraded to 7.18.x and `uuid` pinned to ≥ 11.1.1 via npm `overrides`: `npm audit --omit=dev` reports 0 vulnerabilities.
- `site/_headers` and `portal/public/_headers`: CSP, HSTS, frame denial, nosniff, referrer and permissions policies (Cloudflare Pages / Netlify format). The site CSP was exercised in a browser on all 9 pages with zero violations. Re-check the portal CSP on staging; if you add a third-party script or domain, extend `connect-src`/`script-src` deliberately.
- Migration `0010_hardening.sql` removed a leftover default execute right from two helper functions; `tests/08_hardening.sql` (33 checks) now guards the structural invariants (RLS everywhere, no anon access, pinned search_path, no TRUNCATE/DELETE on ledgers), SQL-injection payloads, mass assignment and direct-table tampering.
- Still required from you: Supabase dashboard settings (signups off, MFA for admins, leaked-password protection), Cloudflare WAF/rate rules, and an independent penetration test on staging.
