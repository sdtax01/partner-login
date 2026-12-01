# Deployment guide

Everything below is a **manual step you perform**; nothing has been deployed or published by the build. Placeholders are marked `YOUR-…`.

## 0. What you need (external services)
| Service | Used for | Cost note |
|---|---|---|
| Supabase project (Pro recommended) | Auth, Postgres, RLS, Realtime, Edge Functions, pg_cron, backups | Free tier has no daily backups/PITR and pauses when idle — use Pro for production data |
| Cloudflare Pages (or Netlify/Vercel) | Static hosting for the website and the portal SPA | Free tier is enough |
| Resend (or any SMTP/HTTP mail API) | Transactional email (application received / approved / payout) | Needs a verified sending domain (SPF/DKIM) |
| Meta WhatsApp Cloud API (optional, later) | Automated WhatsApp. **Not required** — click-to-chat reminders work without it | Business verification + approved templates |
| DNS access for shreedigitax.com | `partners.` sub-domain, email records | — |

## 1. Supabase
1. Create the project. Note the **Project URL**, **anon key**, **service_role key** (never put service_role in any browser file).
2. Install the CLI, `supabase login`, `supabase link --project-ref YOUR-PROJECT-REF`.
3. Auth settings (also in `supabase/config.toml`; for hosted projects set in Dashboard > Authentication): **disable "Allow new users to sign up"**, minimum password length 10, email confirmations on, Site URL `https://partners.shreedigitax.com`, redirect URLs `https://partners.shreedigitax.com/set-password`.
4. Apply migrations in order: `supabase db push` (runs `supabase/migrations/0001…0010`). Enable **pg_cron** (Dashboard > Database > Extensions) *before* pushing, or the 5-minute job is skipped — then use the `scheduler` function (step 3.4).
5. Database > Replication: confirm `supabase_realtime` includes the tables migrations add (done automatically).
6. Create the first super admin (once):
   - Dashboard > Authentication > Add user (email + password, tick *Auto confirm*).
   - SQL editor: `select public.bootstrap_first_admin('<that user uuid>', 'Your Name', 'you@example.com');` — it refuses to run again once a super admin exists.
7. Back up: enable daily backups / PITR (Pro).

## 2. Edge Functions
```
cp supabase/functions/.env.example supabase/functions/.env   # fill in real values
supabase secrets set --env-file supabase/functions/.env
supabase functions deploy --no-verify-jwt
```
Required secrets: `ALLOWED_ORIGINS` (website + www + portal origins, comma-separated, no trailing slash), `PORTAL_URL`, `RATE_SALT` (random 32+ chars), `CRON_SECRET` (random 32+ chars). Email: `RESEND_API_KEY`, `MAIL_FROM`. Optional WhatsApp: `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`.
`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected by Supabase.

### 2.1 Schedule outbox + jobs
- If pg_cron is on, jobs run every 5 minutes inside Postgres (`run_scheduled_jobs`).
- Emails are sent by the `process-outbox` function. Call it every minute: Dashboard > Integrations > Cron (or any cron) → HTTP POST `https://YOUR-PROJECT-REF.supabase.co/functions/v1/process-outbox` with header `Authorization: Bearer <CRON_SECRET>`.
- Without pg_cron, also schedule `…/functions/v1/scheduler` with the same header every 5 minutes.

## 3. Website (static)
1. Edit `site/assets/js/config.js`: `apiBase: 'https://YOUR-PROJECT-REF.supabase.co/functions/v1'`; to store enquiries in the backend also set `formEndpoint: '<apiBase>/enquiry'`.
2. Regenerate if you changed content: `cd site && PORTAL_URL=https://partners.shreedigitax.com python3 tools/build.py`.
3. Upload the `site/` folder contents (excluding `tools/`) to your host (Cloudflare Pages: connect repo, build command none, output directory `site`).
4. Review `privacy-policy.html` and `partnership-terms.html` with your legal advisor, then set `LEGAL_REVIEWED = True` in `site/tools/build_partner.py` and rebuild (this removes the "draft" banner).

## 4. Portal (partners.shreedigitax.com, includes /admin)
```
cd portal && cp .env.example .env     # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_FUNCTIONS_URL
npm ci && npm test && npm run build   # output: portal/dist
```
Host `portal/dist` as a single-page app (Cloudflare Pages: output `dist`; `public/_redirects` already rewrites all paths to `index.html`). The anon key is public by design; every table is protected by RLS.

## 5. DNS
- `partners` CNAME → your Pages project (e.g. `YOUR-PORTAL.pages.dev`).
- Apex/`www` → website Pages project.
- Email (Resend): add the SPF/DKIM records Resend shows for `shreedigitax.com`.

## 6. Smoke tests after deploy (run in order)
1. Website → Become a Partner → submit a test application → you get an application ID; the admin sees it under Applications and gets a notification; the applicant gets the "received" email (within ~1–2 minutes).
2. Track the application on the page (ID + mobile) → "Pending Approval".
3. Admin Portal → Applications → Approve → applicant receives the approval email → opens `…/forgot-password`, sets a password → signs in at `/login` and lands on the Partner dashboard.
4. Partner adds a lead; admin sees it in CRM; adding the same mobile as another partner creates a duplicate flag.
5. Admin creates an invoice, records a payment, verifies it → a commission appears for the partner at the agreement rate; approve it; record a payout with a UTR → partner statement shows it.
6. Accept analytics on the website, browse services → Admin > Live Website Analytics shows the visit within seconds.
7. As a partner try to open `/admin` (redirects) and in the browser console try to read another partner's rows (returns nothing).

## 7. Rollback
- Database: prefer **point-in-time restore**. `supabase/rollback/rollback_all.sql` removes everything the migrations created (destructive; needs written approval; tested on a scratch database).
- Edge Functions: redeploy the previous commit (`git checkout <tag> && supabase functions deploy`).
- Website/portal: roll back the hosting deployment to the previous build (Cloudflare Pages keeps history).
