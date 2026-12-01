# Shree Digitax Solutions — website (shreedigitax.com)

Static, deployment-ready site. No framework, no build step needed to host it — upload the folder as-is.

Pages (URLs unchanged): `index.html`, `about.html`, `services.html`, `products.html` (Vouchacloud ERP), `testimonials.html`, `contact.html`.

## Deploy
Upload everything in this folder to the repo root / web host (GitHub Pages, Netlify, Cloudflare Pages, cPanel…). Canonical domain: `https://shreedigitax.com`.

## Folder layout
- `assets/css/main.css` — shared design system. Shree Digitax palette (burgundy/gold) by default; the Vouchacloud palette (blue/cyan/teal) is scoped to `.theme-vc` and `.vc-band`.
- `assets/js/main.js` — navbar, drawer, scroll progress, GSAP/ScrollTrigger animations, counters, carousel, form handling. Works without GSAP; respects `prefers-reduced-motion`.
- `assets/js/config.js` — **edit this** for phone, email and the form endpoint.
- `assets/vendor/` — GSAP 3.12.5 + ScrollTrigger (self-hosted).
- `assets/img/` — logos (transparent PNG/WebP), favicon, social-share images.
- `tools/build.py` — regenerates all pages + `sitemap.xml` + `robots.txt` (`python3 tools/build.py`). Edit content/components there, then rebuild. Icons: Lucide, inlined from `tools/icons/`.

## Enquiry forms
No backend exists on a static host, so nothing is faked:
- Default: the validated form opens WhatsApp (+91 70308 27708) with the enquiry pre-filled.
- To receive enquiries by email, create a free form endpoint (e.g. Formspree) and paste its URL into `formEndpoint` in `assets/js/config.js`. Forms then POST JSON to it and show an on-page success message.
- Spam protection: hidden honeypot field, minimum fill-time check, strict phone/email validation.

## Items to confirm before going live
1. **Client count** — the old site said both "500+" and "100+" clients. It is omitted until you confirm one figure. Ratings such as "4.9/5", "98% retention" and "100% on-time filing" were removed as unverifiable.
2. **Vouchacloud ERP features** — no feature list was provided, so none are claimed. Dashboard visuals are labelled "Illustrative UI concept · sample data". Add confirmed modules to `build_products()` in `tools/build.py`.
3. **Postal address / Google Map** — not provided, so not shown (and omitted from structured data). Add when available.
4. **Testimonials** — carried over from the existing site unchanged; confirm they are genuine and permitted for use.
5. **Email** — the old Services page used `accounts@sdtax.co.in`; the site now uses `accounts@shreedigitax.com` everywhere.
6. "9+ years" is kept from the old site (it also said "since 2015"); confirm the figure.
