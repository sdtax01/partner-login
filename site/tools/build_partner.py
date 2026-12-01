"""Revenue Sharing Program pages (recruitment page, privacy policy, partnership terms).
Imported by tools/build.py; reuses its head()/header()/footer()/icon() helpers so the shared design system and nav stay in one place.

All numbers on the public page are ILLUSTRATIVE marketing copy and live in the constants below (change here, rebuild).
The real percentages are configured per partner in the Admin Portal and governed by each signed agreement.
"""
import html, json, math
import build as B

esc = html.escape
SHARE_COMPANY, SHARE_PARTNER, EXAMPLE = 65, 35, 10000
LEGAL_REVIEWED = False      # flip to True once your advisor has approved privacy-policy / partnership-terms text (removes the draft banner)
LASTMOD = "2026-11-29"
inr = lambda n: "₹" + format(int(n), ",")                      # 10,000 -> ₹10,000 (values used here are < 1 lakh)
PAGE = "revenue-sharing-program.html"
TITLE = "Join Our Revenue Sharing Program – Let's Grow Together"
DESC = ("Partner with Shree Digitax Solutions: introduce businesses to reliable taxation, accounting and compliance services and earn an agreed "
        "percentage of eligible revenue collected from clients you introduce. Apply to become a partner.")

FEATURES = [
    ("indian-rupee", "Revenue Sharing Opportunities", "Earn an agreed share of eligible revenue collected from the clients you introduce."),
    ("briefcase", "Professional Service Delivery Support", "Shree Digitax handles the professional work, service quality and client standards."),
    ("lock", "Dedicated Partner Login", "A private workspace of your own — you see only your clients and your records."),
    ("layout-dashboard", "Client Management Dashboard", "Track every lead from first conversation to onboarded client in one place."),
    ("clock", "Follow-up Management", "Scheduled follow-ups, call outcomes and timely reminders so no opportunity is missed."),
    ("eye", "Transparent Commission Tracking", "See how every commission is calculated — eligible amount, rate and status — and download statements."),
    ("chart-column", "Business Performance Monitoring", "Live view of your pipeline, conversions and earnings as they build."),
    ("handshake", "Long-Term Collaboration", "A professional, lasting relationship built on clear terms and prompt, documented settlements."),
]
WHO = ["Independent Business Consultants", "Freelancers", "Accountants and Bookkeepers", "Business Development Professionals", "Entrepreneurs",
       "Business Consultants", "Professionals with proprietor and SME networks", "Individuals interested in professional business collaboration"]
STEPS = [("Apply for Partnership", "Submit the short application below."), ("Get Admin Approval", "Our team reviews it and emails your login invitation."),
         ("Introduce Prospective Clients", "Add leads in your partner workspace and nurture the relationship."),
         ("Shree Digitax Delivers Professional Services", "We onboard the client and deliver the work to professional standards."),
         ("Earn Your Agreed Revenue Share", "After verified collection, your agreed share is calculated and settled after admin approval.")]
FAQ = [
    ("Is income guaranteed?", "No. Earnings depend entirely on the clients you introduce who engage Shree Digitax and make payments. We do not guarantee income, client numbers or any minimum earnings."),
    ("What percentage will I receive?", f"The page shows an illustrative {SHARE_PARTNER}% collaborator share. The actual percentage, the eligible revenue base and any conditions are set out in your individual signed partner agreement."),
    ("Can I provide tax or accounting services myself under this programme?", "No. Joining does not authorise you to independently provide regulated professional services. Shree Digitax Solutions delivers the professional services; you introduce prospective clients and maintain the relationship."),
    ("When is commission calculated?", "Only on verified client payments actually received by Shree Digitax, after excluding GST and other agreed exclusions. Unpaid invoices do not earn commission, and payouts are approved by Shree Digitax before settlement."),
    ("How do I apply and how long does approval take?", "Complete the application form on this page. Our team reviews each application and will email you the outcome; you can track the status here using your application ID. Partner access stays restricted until approval."),
]


def _hero_svg():
    cx, cy, R = 260, 215, 150
    nodes, lines = [], []
    for i in range(6):
        a = math.radians(-90 + i * 60)
        x, y = cx + R * math.cos(a), cy + R * math.sin(a) * 0.92
        lines.append(f'<line x1="{cx}" y1="{cy}" x2="{x:.1f}" y2="{y:.1f}" class="pn-line"/>')
        nodes.append(f'<g class="pn-node" style="--d:{i * 0.35:.2f}s"><circle cx="{x:.1f}" cy="{y:.1f}" r="30"/>'
                     f'<circle cx="{x:.1f}" cy="{y - 6:.1f}" r="6.5" class="pn-p"/><path d="M{x - 11:.1f} {y + 13:.1f}a11 11 0 0 1 22 0" class="pn-p"/></g>')
    return (f'<svg class="partner-art" viewBox="0 0 520 430" role="img" aria-label="Illustration: partners connected to Shree Digitax Solutions through shared growth">'
            '<defs><radialGradient id="pg1" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#F8EBCB"/><stop offset="1" stop-color="#C6A15B"/></radialGradient>'
            '<linearGradient id="pg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#761D2B"/><stop offset="1" stop-color="#A52235"/></linearGradient></defs>'
            '<circle cx="260" cy="215" r="196" class="pn-halo"/>' + "".join(lines) +
            f'<circle cx="{cx}" cy="{cy}" r="68" fill="url(#pg2)"/><circle cx="{cx}" cy="{cy}" r="68" class="pn-ring"/>'
            f'<text x="{cx}" y="{cy + 16}" text-anchor="middle" class="pn-rs">₹</text>' + "".join(nodes) +
            f'<g class="pn-chip"><rect x="30" y="338" width="128" height="46" rx="23"/><text x="94" y="368" text-anchor="middle">{SHARE_COMPANY}% Shree Digitax</text></g>'
            f'<g class="pn-chip pn-chip--gold"><rect x="362" y="338" width="128" height="46" rx="23"/><text x="426" y="368" text-anchor="middle">{SHARE_PARTNER}% Collaborator</text></g>'
            '</svg>')


def _field(fid, label, ctl, required=False, hint=""):
    star = " *" if required else ""
    h = f'<small class="hint" id="{fid}-h">{hint}</small>' if hint else ""
    return f'<div class="field"><label for="{fid}">{label}{star}</label>{ctl}{h}<span class="err" role="alert"></span></div>'


def _form():
    o = lambda items, ph: f'<option value="">{ph}</option>' + "".join(f"<option>{esc(i)}</option>" for i in items)
    bg = ["Independent Business Consultant", "Freelancer", "Accountant / Bookkeeper", "Business Development Professional", "Entrepreneur", "Business Consultant", "Other"]
    exp = ["Less than 1 year", "1–3 years", "3–5 years", "5–10 years", "More than 10 years"]
    cap = ["1–2 per month", "3–5 per month", "6–10 per month", "More than 10 per month", "Not sure yet"]
    return f'''<form id="partner-form" novalidate aria-describedby="partner-status">
 <div class="row2">{_field("pf-name", "Full name", '<input id="pf-name" name="full_name" required autocomplete="name" maxlength="120">', True)}
 {_field("pf-mobile", "Mobile number", '<input id="pf-mobile" name="mobile" type="tel" required autocomplete="tel" inputmode="tel" placeholder="98XXXXXXXX">', True)}</div>
 <div class="row2">{_field("pf-email", "Email", '<input id="pf-email" name="email" type="email" required autocomplete="email" maxlength="160">', True)}
 {_field("pf-city", "City", '<input id="pf-city" name="city" required autocomplete="address-level2" maxlength="80">', True)}</div>
 <div class="row2">{_field("pf-bg", "Professional background", f'<select id="pf-bg" name="professional_background" required>{o(bg, "Select your background")}</select>', True)}
 {_field("pf-occ", "Current occupation", '<input id="pf-occ" name="occupation" required maxlength="120">', True)}</div>
 <div class="row2">{_field("pf-exp", "Business experience", f'<select id="pf-exp" name="business_experience" required>{o(exp, "Select experience")}</select>', True)}
 {_field("pf-cap", "Expected client acquisition capacity", f'<select id="pf-cap" name="expected_capacity" required>{o(cap, "Select an estimate")}</select>', True, "An honest estimate is fine — this is not a commitment.")}</div>
 {_field("pf-why", "Why do you want to join?", '<textarea id="pf-why" name="motivation" required maxlength="1500" placeholder="Tell us about your network and how you would like to collaborate…"></textarea>', True)}
 {_field("pf-comm", "Preferred communication method", f'<select id="pf-comm" name="preferred_comm" required>{o(["WhatsApp", "Phone call", "Email"], "Select one").replace("<option>WhatsApp", "<option value=whatsapp>WhatsApp").replace("<option>Phone call", "<option value=phone>Phone call").replace("<option>Email", "<option value=email>Email")}</select>', True)}
 <div class="field field--check"><label class="check"><input type="checkbox" name="terms_accepted" required><span>I have read and agree to the <a href="partnership-terms.html" target="_blank" rel="noopener">Partnership Terms</a>. *</span></label><span class="err" role="alert"></span></div>
 <div class="field field--check"><label class="check"><input type="checkbox" name="privacy_accepted" required><span>I accept the <a href="privacy-policy.html" target="_blank" rel="noopener">Privacy Policy</a> and consent to Shree Digitax Solutions contacting me about my application. *</span></label><span class="err" role="alert"></span></div>
 <div class="hp" aria-hidden="true"><label>Leave this empty<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
 <button class="btn btn--primary" type="submit" style="width:100%" data-track-label="apply-submit">Submit application {B.icon("arrow-right")}</button>
</form>
<div class="form-status" id="partner-status" role="status" aria-live="polite"></div>
<div id="partner-success" class="success-panel" hidden>
  <span class="ic">{B.icon("circle-check")}</span><h3>Application received — Pending Approval</h3>
  <p>Your application ID is <strong data-app-code class="code"></strong>. Please note it down. Our team will review your application and email you the outcome. Your partner login stays inactive until it is approved.</p>
  <p class="muted">You can check the status any time using the tracker on this page.</p>
</div>'''


def build_revenue_sharing():
    hero = f'''<section class="hero hero--partner"><div class="container hero__grid">
  <div class="hero__copy">
    <span class="hero__badge"><i></i>Revenue Sharing Program</span>
    <h1 class="h-display"><span class="split-line"><span>LET’S GROW</span></span><span class="split-line"><span class="grad-text">TOGETHER!</span></span></h1>
    <p class="partner-sub">Your Network. Our Expertise. Shared Growth.</p>
    <p class="lead">Partner with Shree Digitax Solutions and turn your professional network into a business opportunity.</p>
    <p class="lead">Connect businesses with reliable taxation, accounting and compliance services, build meaningful client relationships and earn an agreed percentage of eligible revenue generated through your referrals.</p>
    <p class="lead"><strong>You focus on business relationships. We focus on professional service delivery.</strong></p>
    <div class="hero__cta"><a class="btn btn--primary" href="#apply" data-track="become-partner" data-track-label="hero">BECOME A PARTNER {B.icon("arrow-right")}</a>
      <a class="btn btn--ghost" href="#model" data-track-label="explore-model">EXPLORE REVENUE SHARING MODEL</a></div>
    <p class="already">Already a Shree Digitax Partner? <a href="{B.PORTAL_URL}/login" rel="noopener">Partner Login</a></p>
  </div>
  <div class="hero__visual">{_hero_svg()}</div></div></section>'''

    model = f'''<section class="section section--grey" id="model"><div class="container">
  {B.section_head("Revenue sharing model", "Grow Together. <span class='grad-text'>Earn Together.</span>", "An illustrative view of how collected revenue is shared between Shree Digitax Solutions and you.")}
  <div class="model" data-stagger>
    <div class="model__chart" data-reveal><div class="sdonut" style="--p:{SHARE_PARTNER}" role="img" aria-label="Illustrative split: {SHARE_COMPANY} percent Shree Digitax Solutions, {SHARE_PARTNER} percent collaborator"><span><b>{SHARE_COMPANY}/{SHARE_PARTNER}</b><small>illustrative</small></span></div>
      <ul class="legend"><li><i class="lg lg--co"></i><b>{SHARE_COMPANY}%</b> Shree Digitax Solutions</li><li><i class="lg lg--pa"></i><b>{SHARE_PARTNER}%</b> Collaborator</li></ul></div>
    <div class="model__calc" data-reveal><h3>Illustrative calculation</h3>
      <table class="calc"><caption class="sr-only">Illustrative revenue share calculation</caption><tbody>
        <tr><th scope="row">Eligible collected revenue</th><td>{inr(EXAMPLE)}</td></tr>
        <tr><th scope="row">Company share ({SHARE_COMPANY}%)</th><td>{inr(EXAMPLE * SHARE_COMPANY // 100)}</td></tr>
        <tr class="hl"><th scope="row">Collaborator share ({SHARE_PARTNER}%)</th><td>{inr(EXAMPLE * SHARE_PARTNER // 100)}</td></tr></tbody></table>
      <p class="fine"><strong>Eligible revenue</strong> means professional fees actually collected from the client and verified by Shree Digitax, excluding GST and other agreed exclusions. Commission is not calculated on unpaid invoices.</p>
      <p class="fine"><strong>Important:</strong> this is an illustration only. The actual percentage, eligible revenue base and commission conditions depend on the signed partner agreement. Income is not guaranteed and client generation is not assured.</p></div>
  </div></div></section>'''

    why = f'''<section class="section"><div class="container">
  {B.section_head("Why join us?", "Everything you need to <span class='grad-text'>collaborate with confidence</span>")}
  <div class="grid grid-4 grid-why" data-stagger>{"".join(f'<div class="why why--stack" data-reveal><span class="ic">{B.icon(i)}</span><div><h3>{esc(t)}</h3><p>{esc(d)}</p></div></div>' for i, t, d in FEATURES)}</div></div></section>'''

    who = f'''<section class="section section--grey"><div class="container">
  {B.section_head("Who can join?", "Built for people with <span class='grad-text'>strong business networks</span>")}
  <ul class="who" data-stagger>{"".join(f'<li data-reveal>{B.icon("check")}<span>{esc(w)}</span></li>' for w in WHO)}</ul>
  <p class="fine center" data-reveal>Joining the programme does not authorise partners to independently provide regulated professional services. All professional services are delivered by Shree Digitax Solutions.</p></div></section>'''

    how = f'''<section class="section"><div class="container">
  {B.section_head("How it works", "Five simple steps <span class='grad-text'>from application to earnings</span>")}
  <ol class="steps5" data-stagger>{"".join(f'<li class="step" data-reveal><div><h3>{esc(t)}</h3><p>{esc(d)}</p></div></li>' for t, d in STEPS)}</ol></div></section>'''

    apply_ = f'''<section class="section section--grey" id="apply"><div class="container">
  {B.section_head("Partner application", "Apply to <span class='grad-text'>become a partner</span>", "Takes about three minutes. Operational access is activated only after admin approval.")}
  <div class="apply-grid">
    <div class="form-card" data-reveal><h3>Partner application</h3>{_form()}</div>
    <div class="apply-side">
      <div class="side-card" data-reveal><span class="ic">{B.icon("lock")}</span><h3>Already a Shree Digitax Partner?</h3><p>Sign in to your private workspace to manage leads, follow-ups and commissions.</p>
        <a class="btn btn--primary" href="{B.PORTAL_URL}/login" rel="noopener">Partner Login {B.icon("arrow-right")}</a></div>
      <div class="side-card" id="track" data-reveal><span class="ic">{B.icon("badge-check")}</span><h3>Track your application</h3><p>Enter the application ID you received and the mobile number you applied with.</p>
        <form id="status-form" novalidate><div class="field"><label for="st-code">Application ID</label><input id="st-code" name="application_code" placeholder="SDP-2026-00001" autocomplete="off"></div>
          <div class="field"><label for="st-mob">Mobile number</label><input id="st-mob" name="mobile" type="tel" inputmode="tel" autocomplete="tel" placeholder="98XXXXXXXX"></div>
          <button class="btn btn--ghost" type="submit">Check status</button></form>
        <div class="form-status" id="status-result" role="status" aria-live="polite"></div></div>
    </div></div></div></section>'''

    faq = f'''<section class="section"><div class="container container--narrow">
  {B.section_head("Good to know", "Frequently asked <span class='grad-text'>questions</span>")}
  <div class="faq" data-reveal>{"".join(f'<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>' for q, a in FAQ)}</div></div></section>'''

    cta = B.cta_block("Ready to grow together?", "Bring your network. We bring the expertise. Apply today and our team will take it from there.",
                      f'<a class="btn btn--light" href="#apply" data-track="become-partner" data-track-label="footer-cta">Become a Partner</a><a class="btn btn--outline-light" href="{B.PORTAL_URL}/login" rel="noopener">Partner Login</a>')

    ld = [{"@context": "https://schema.org", "@type": "WebPage", "name": TITLE, "url": f"{B.SITE}/{PAGE}", "description": DESC, "inLanguage": "en-IN",
           "isPartOf": {"@type": "WebSite", "name": "Shree Digitax Solutions", "url": B.SITE + "/"}},
          {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
              {"@type": "ListItem", "position": 1, "name": "Home", "item": B.SITE + "/"},
              {"@type": "ListItem", "position": 2, "name": "Revenue Sharing Program", "item": f"{B.SITE}/{PAGE}"}]},
          {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
              {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]}]
    page = B.head(TITLE, DESC, PAGE, extra_ld=ld) + B.header(PAGE) + hero + model + why + who + how + apply_ + faq + cta + B.footer(extra_scripts='<script src="assets/js/partner-form.js" defer></script>')
    B.write(PAGE, page)


# ------------------------------------------------------------------ legal pages
def _legal(path, title, desc, intro, sections):
    banner = "" if LEGAL_REVIEWED else '<p class="legal-draft" role="note"><strong>Draft for legal review.</strong> This document has not yet been approved by Shree Digitax Solutions’ legal advisor.</p>'
    body = "".join(f'<section id="{sid}"><h2>{esc(h)}</h2>{p}</section>' for sid, h, p in sections)
    hero = f'''<section class="page-hero"><div class="container"><div class="crumbs"><a href="index.html">Home</a> / {esc(title)}</div>
  <h1 class="h-display" style="max-width:20ch">{esc(title)}</h1><p class="lead">{esc(intro)}</p></div></section>'''
    main = f'<section class="section"><div class="container container--narrow prose">{banner}<p class="muted">Last updated: {LASTMOD}</p>{body}</div></section>'
    B.write(path, B.head(f"{title} | Shree Digitax Solutions", desc, path) + B.header(path) + hero + main + B.footer())


def build_privacy():
    email = B.EMAIL
    S = [
        ("who", "Who we are", f"<p>Shree Digitax Solutions (“we”, “us”) provides taxation, accounting and compliance services and runs a partner network. This policy explains what personal data we handle on shreedigitax.com and in our partner portal, why, and the choices you have. Questions: <a href=\"mailto:{email}\">{email}</a>.</p>"),
        ("data", "What we collect", "<ul><li><strong>Enquiries:</strong> name, phone, email, service of interest and your message when you contact us.</li><li><strong>Partner applications:</strong> the details you enter in the application form (name, contact details, city, background, occupation, experience, motivation, communication preference).</li><li><strong>Partner portal and client records:</strong> information partners and our team record about prospective and existing clients (contact details, requirements, follow-ups, communications, invoices and payments).</li><li><strong>Website analytics</strong> (only if you accept — see below).</li></ul>"),
        ("use", "Why we use it", "<p>To respond to enquiries, assess partner applications, deliver professional services, manage client relationships, calculate and settle partner commissions, keep records required by law, secure our systems and improve our website. We rely on your consent or on the need to provide the service you asked for.</p>"),
        ("analytics", "Website analytics and your choice", "<p>We use our own lightweight analytics to understand which pages and services are useful. It starts <strong>only after you click “Accept analytics”</strong>. It uses a random anonymous identifier stored in your browser (no cookies), records page views, clicks on WhatsApp/phone/email links, form start/submit events, approximate device type and where you came from (referrer/UTM). It does <strong>not</strong> record your IP address, fingerprint your device, or read anything you type into forms. If your browser sends Do Not Track or Global Privacy Control we treat it as a refusal. You can change your choice at any time using “Privacy settings” in the page footer. Raw analytics data is deleted after the retention period configured by us (currently up to 13 months).</p>"),
        ("sharing", "Who we share it with", "<p>We do not sell personal data. We use trusted service providers to operate the service — for example cloud hosting and database (Supabase), email delivery, and, where enabled and with consent, the WhatsApp Business Platform. They process data on our instructions. We may also disclose data where required by law.</p>"),
        ("whatsapp", "WhatsApp and email messages", "<p>We send automated WhatsApp or email messages only where there is a recorded basis for contacting you (for example your enquiry or consent). Consent records are kept, and you can ask us to stop at any time.</p>"),
        ("retention", "How long we keep it", "<p>We keep data only as long as needed for the purposes above and for legal, tax and accounting record-keeping. Unsuccessful partner applications and unconverted enquiries are reviewed periodically and deleted when no longer needed.</p>"),
        ("rights", "Your rights", f"<p>You may ask us to give you access to your personal data, correct it, erase it where we are not required to keep it, or withdraw consent. Write to <a href=\"mailto:{email}\">{email}</a>; we will respond within a reasonable time. You may also raise a grievance with the same contact.</p>"),
        ("security", "Security", "<p>Access to the partner portal is by individual login; partners can see only their own records. Data is encrypted in transit and access is restricted and logged. No system is perfectly secure, and we will act promptly on any incident.</p>"),
        ("children", "Children", "<p>Our website and programme are not directed at children under 18.</p>"),
        ("changes", "Changes", "<p>We may update this policy and will change the date above when we do.</p>"),
    ]
    _legal("privacy-policy.html", "Privacy Policy", "How Shree Digitax Solutions collects, uses and protects personal data on its website and partner portal, including analytics choices.",
           "What we collect, why, and the choices you have.", S)


def build_terms():
    S = [
        ("nature", "Nature of the programme", "<p>The Revenue Sharing Program lets independent collaborators introduce prospective clients to Shree Digitax Solutions. A collaborator is an independent party — not an employee, partner in law, or agent of Shree Digitax Solutions — unless a signed agreement says otherwise. This page is an indicative summary; the individual signed partner agreement prevails.</p>"),
        ("services", "Professional services", "<p>All taxation, accounting, GST, TDS, income-tax, registration and advisory services are delivered by Shree Digitax Solutions. Joining the programme does not authorise a collaborator to independently provide, or hold themselves out as providing, regulated professional services, or to give assurances on behalf of Shree Digitax Solutions about outcomes, timelines or fees.</p>"),
        ("share", "Revenue sharing", "<p>Collaborators receive an agreed percentage (or agreed fixed amount) of <strong>eligible collected revenue</strong> from clients they introduce. Eligible revenue means professional fees actually received and verified by Shree Digitax Solutions, excluding GST and other agreed exclusions. Rates may differ by partner and service and are recorded in the agreement; a later agreement does not change commissions already calculated. Figures shown on the website (for example a 65% / 35% split on ₹10,000) are illustrations only.</p>"),
        ("conditions", "Calculation, approval and payment", "<p>Commission is calculated only from verified payments — never on unpaid invoices. Refunds, credit notes and adjustments reverse or adjust commission proportionately. Every payout is approved by Shree Digitax Solutions and recorded with a transaction reference. Disputes may be raised through the portal and will be reviewed in good faith.</p>"),
        ("noguarantee", "No guarantee", "<p>Shree Digitax Solutions does not guarantee any income, minimum earnings, volume of clients or continuity of engagement. Whether a prospect becomes a client is at the sole discretion of Shree Digitax Solutions and the prospect.</p>"),
        ("clients", "Client ownership and duplicates", "<p>Each client record belongs to one originating collaborator at a time. Existing Shree Digitax clients and clients already introduced by another collaborator cannot be claimed. Duplicate or disputed introductions are resolved by Shree Digitax Solutions, and ownership changes are recorded.</p>"),
        ("conduct", "Conduct", "<p>Collaborators must be truthful, must not make misleading statements or guarantees, must not collect fees on behalf of Shree Digitax Solutions unless expressly authorised in writing, must respect client confidentiality and data-protection obligations, and must contact prospects only lawfully and with appropriate permission.</p>"),
        ("confidentiality", "Confidentiality and data", "<p>Client and business information accessed through the programme is confidential and may be used only to perform the collaboration. See our <a href=\"privacy-policy.html\">Privacy Policy</a>.</p>"),
        ("suspension", "Suspension and termination", "<p>Shree Digitax Solutions may suspend or end a collaboration for breach, misconduct or business reasons. Commission on verified collections earned before termination remains payable as provided in the agreement. Portal access ends on suspension or termination.</p>"),
        ("law", "Governing law", "<p>Indian law governs these terms and the agreement. The agreement will specify the courts and any dispute-resolution method.</p>"),
    ]
    _legal("partnership-terms.html", "Partnership Terms", "Indicative summary of the terms of the Shree Digitax Solutions Revenue Sharing Program for independent collaborators.",
           "An indicative summary — your signed partner agreement prevails.", S)


def build_all():
    build_revenue_sharing(); build_privacy(); build_terms()
