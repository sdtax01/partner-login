#!/usr/bin/env python3
"""Static site generator for shreedigitax.com.

Run:  python3 tools/build.py
Writes the six HTML pages, sitemap.xml and robots.txt into the project root.
Shared header / footer / head live here once, so every page stays consistent.
Icons come from the Lucide set (tools/icons/*.svg) and are inlined as SVG (no runtime JS).
"""
import json, os, re, html
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ICON_DIR = Path(os.environ.get("ICON_DIR", ROOT / "tools" / "icons"))
SITE = "https://shreedigitax.com"
PHONE_DISPLAY, PHONE_WA, EMAIL = "+91 70308 27708", "917030827708", "accounts@shreedigitax.com"
HOURS = "Mon–Sat, 9 AM–7 PM"
PORTAL_URL = os.environ.get("PORTAL_URL", "https://partners.shreedigitax.com").rstrip("/")   # Partner Portal origin (see docs)
WA = lambda msg: f"https://wa.me/{PHONE_WA}?text=" + re.sub(r"[ ]", "%20", msg.replace("\n", "%0A"))

# ----------------------------------------------------------------- helpers
_icon_cache = {}
def icon(name, cls="icon"):
    if name not in _icon_cache:
        raw = (ICON_DIR / f"{name}.svg").read_text()
        inner = re.sub(r"^.*?<svg[^>]*>|</svg>\s*$|<!--.*?-->", "", raw, flags=re.S).strip()
        _icon_cache[name] = inner
    return f'<svg class="{cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{_icon_cache[name]}</svg>'

esc = html.escape
_uid = [0]
def uid(p="x"):
    _uid[0] += 1
    return f"{p}{_uid[0]}"

# ----------------------------------------------------------------- content (preserved from the existing site)
SERVICES = [
    dict(slug="gst", icon="landmark", title="GST Compliance",
         desc="Complete Goods & Services Tax management from registration through to monthly and annual return filing.",
         bullets=["GST Registration & Amendment", "GSTR-1 & GSTR-3B Monthly Filing", "GSTR-9 Annual Return", "ITC Reconciliation & Audit", "GST Notice & Compliance Support"],
         ideal="Traders, manufacturers and service providers who need dependable GST filing.", related=["itr", "tds", "msme"]),
    dict(slug="itr", icon="file-text", title="Income Tax Returns",
         desc="Accurate ITR filing for salaried individuals, professionals, partnerships and companies.",
         bullets=["ITR-1 to ITR-6 All Forms", "Salaried & Business Income", "Capital Gains & Investment Planning", "Tax Savings & Deduction Advisory", "Advance Tax & Refund Follow-up"],
         ideal="Individuals, professionals, firms and companies filing every year.", related=["tds", "pan", "gst"]),
    dict(slug="tds", icon="indian-rupee", title="TDS Refund",
         desc="Expert processing of TDS refund claims with complete documentation support.",
         bullets=["TDS Mismatch Resolution", "Form 26AS Reconciliation", "Refund Status Tracking", "TDS Certificate Form 16 / 16A", "Notice Response Support"],
         ideal="Taxpayers whose refund is delayed, mismatched or stuck.", related=["itr", "pan", "gst"]),
    dict(slug="msme", icon="factory", title="MSME Registration",
         desc="Udyam registration and access to all government scheme benefits for MSMEs.",
         bullets=["Udyam Registration Certificate", "Government Scheme Benefits", "Priority Sector Lending Access", "Classification Advisory", "Update & Amendment Support"],
         ideal="Micro, small and medium enterprises seeking recognition and scheme access.", related=["shop", "startup", "gst"]),
    dict(slug="shop", icon="store", title="Shop Act Licence",
         desc="Hassle-free Shop & Establishment Act registration and renewal services.",
         bullets=["New Licence Registration", "Annual Renewal Services", "Name & Address Amendments", "Compliance Advisory", "Multi-branch Registration"],
         ideal="Retailers, offices and establishments needing a valid licence.", related=["msme", "startup", "rent"]),
    dict(slug="rent", icon="house", title="Online Rent Agreement",
         desc="Legally valid, e-stamped rental agreements drafted and delivered digitally.",
         bullets=["E-Stamped & Notarised", "Residential & Commercial", "Quick 24-hour Turnaround", "Digital & Print Delivery", "Custom Clause Drafting"],
         ideal="Landlords and tenants who want a valid agreement without the queue.", related=["shop", "pan", "startup"]),
    dict(slug="pan", icon="id-card", title="PAN / TAN",
         desc="New applications, corrections and changes for PAN and TAN accounts.",
         bullets=["New PAN & TAN Application", "Name & Date of Birth Correction", "Address & Contact Update", "Duplicate PAN Card", "Linking & Verification"],
         ideal="Anyone applying for, correcting or recovering a PAN or TAN.", related=["itr", "tds", "startup"]),
    dict(slug="startup", icon="rocket", title="Startup Consultation",
         desc="End-to-end advisory for new businesses from legal structure to tax-efficient operations.",
         bullets=["Company & LLP Incorporation", "Legal Structure Advisory", "Startup India Registration", "Compliance Calendar Setup", "Investor-ready Documentation"],
         ideal="Founders setting up a new venture the right way from day one.", related=["msme", "gst", "sop"]),
    dict(slug="sop", icon="workflow", title="SOP Implementation",
         desc="Designing SOPs and internal policies that bring structure, efficiency and audit-readiness.",
         bullets=["Process Documentation", "Financial Policy Design", "Internal Audit Readiness", "Workflow Optimisation", "Training & Rollout Support"],
         ideal="Growing businesses that need clear, repeatable internal processes.", related=["startup", "gst", "itr"]),
]
SVC = {s["slug"]: s for s in SERVICES}

TESTIMONIALS = [
    ("RP", "Rahul Patil", "Director, Patil Enterprises", "Shree Digitax handled our GST registration and monthly filing seamlessly. Their team is proactive, responsive and highly professional. I recommend them to any growing business without reservation."),
    ("SM", "Sneha Mehta", "Software Engineer, Pune", "Filed my ITR for three consecutive years with them. The process is entirely online, extremely quick and they consistently maximise my refunds. Zero stress and zero paperwork."),
    ("AK", "Amit Kulkarni", "Founder, Kulkarni Foods", "They completed my startup registration, Shop Act licence and MSME certificate within a week. The consultation was thorough and every question was answered patiently."),
    ("PD", "Priya Deshpande", "Freelance Consultant, Mumbai", "Got my TDS refund processed in just 10 days. I had tried elsewhere and failed. Shree Digitax resolved the mismatch issue swiftly and kept me informed throughout. Outstanding service."),
    ("VJ", "Vijay Joshi", "Property Owner, Nashik", "My online rent agreement was delivered within 24 hours — properly e-stamped and legally valid. Fast, professional and affordable. Will use them again for all compliance needs."),
    ("NS", "Neeta Sawant", "CFO, Sawant Traders", "The SOP implementation they designed transformed our accounts department completely. Clear processes, better audit readiness and an incredibly knowledgeable team. Worth every rupee."),
    ("MR", "Manish Rane", "Retailer, Thane", "Renewed my Shop Act licence in a day. No visits required, no confusion. Just sent the documents on WhatsApp and it was done. Extremely convenient service."),
    ("DP", "Deepa Patkar", "Salaried Professional, Nagpur", "They helped me claim deductions I was completely unaware of. My tax liability dropped significantly. The team is genuinely expert and proactive with advice."),
    ("SK", "Suresh Kale", "MSME Owner, Aurangabad", "MSME registration was completed within 2 days. The team was clear about every step and the follow-up support for government scheme access was excellent."),
]

WHY = [
    ("zap", "Fast Turnaround", "Most services delivered within 24–48 hours with real-time status updates."),
    ("shield-check", "Secure & Confidential", "Complete confidentiality and data security for all your personal and financial information."),
    ("badge-check", "Expert CA Team", "Guided by qualified chartered accountants with 9+ years of hands-on experience."),
    ("smartphone", "Fully Digital", "Submit documents, track progress and receive deliverables entirely online from anywhere."),
    ("eye", "Transparent Pricing", "Fixed, competitive fees — no hidden charges. You know exactly what you pay."),
    ("handshake", "Dedicated Support", "A dedicated relationship manager on WhatsApp, email and call for every client."),
]
VALUES = [
    ("target", "Accuracy", "Every return, registration and document is reviewed meticulously before submission."),
    ("lock", "Confidentiality", "Your financial data is handled with absolute discretion and data security."),
    ("timer", "Timeliness", "On-time delivery is non-negotiable — we track every deadline proactively."),
    ("eye", "Transparency", "Clear pricing, honest advice and no surprises — ever."),
    ("smartphone", "Digital-First", "Fully paperless, cloud-based processes accessible from any device."),
    ("handshake", "Partnership", "We treat every client as a long-term partner, not a transaction."),
]

NAV = [("index.html", "Home"), ("about.html", "About Us"), ("services.html", "Services"),
       ("products.html", "Products"), ("revenue-sharing-program.html", "Partner With Us"), ("testimonials.html", "Testimonials"), ("contact.html", "Contact Us")]

# ----------------------------------------------------------------- components
def dashboard(brand="Shree Digitax", title="Compliance overview", nav=None, kpis=None, rows=None, tag="Illustrative sample data", compact=False):
    nav = nav or [("layout-dashboard", "Dashboard", True), ("receipt", "Invoices", False), ("landmark", "GST", False), ("file-chart-column", "Reports", False), ("settings", "Settings", False)]
    kpis = kpis or [("Sales", "₹ 8.4L", "+12%"), ("Payable", "₹ 1.9L", "−4%"), ("Pending", "12", "tasks")]
    rows = rows or [("GSTR-3B filing", "20 Mar", "wait", "Pending"), ("TDS challan", "15 Mar", "ok", "Done"), ("Payroll — March", "31 Mar", "wait", "Due soon"), ("ITR review", "05 Apr", "ok", "Done")]
    g = uid("lg")
    bars = "".join(f'<span style="--h:{h}%;--i:{i}"></span>' for i, h in enumerate([42, 64, 51, 78, 60, 88, 72]))
    side = "".join(f'<a class="{"on" if on else ""}">{icon(ic)}{esc(lbl)}</a>' for ic, lbl, on in nav)
    kp = "".join(f'<div class="kpi"><small>{esc(a)}</small><b>{esc(b)}</b><em>{esc(c)}</em></div>' for a, b, c in kpis)
    tr = "".join(f'<tr><td>{esc(a)}</td><td>{esc(b)}</td><td><span class="pill {c}">{esc(d)}</span></td></tr>' for a, b, c, d in rows)
    return f'''<div class="dash{' dash--compact' if compact else ''}" role="img" aria-label="Illustrative dashboard interface with charts and tables ({esc(tag)})">
  <div class="dash__bar"><i></i><i></i><i></i><span>{esc(brand)} — {esc(title)}</span></div>
  <div class="dash__body">
    <div class="dash__side"><div class="logo-dot"><i></i>{esc(brand.split()[0])}</div>{side}</div>
    <div class="dash__main">
      <div class="kpis">{kp}</div>
      <div class="panels">
        <div class="panel"><h4>Monthly overview</h4><div class="bars">{bars}</div></div>
        <div class="panel"><h4>Trend</h4>
          <svg class="line" viewBox="0 0 200 90" preserveAspectRatio="none"><defs><linearGradient id="{g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--a2)" stop-opacity=".45"/><stop offset="1" stop-color="var(--a2)" stop-opacity="0"/></linearGradient></defs>
          <path class="fill" style="fill:url(#{g})" d="M0 70 C25 62 40 68 60 50 S105 52 125 34 S170 30 200 12 V90 H0Z"/><path class="ln" d="M0 70 C25 62 40 68 60 50 S105 52 125 34 S170 30 200 12"/></svg></div>
      </div>
      <div class="panel"><h4>Upcoming tasks</h4><table class="tbl"><thead><tr><th>Task</th><th>Due</th><th>Status</th></tr></thead><tbody>{tr}</tbody></table></div>
    </div>
  </div>
  <span class="sample-tag">{esc(tag)}</span>
</div>'''

def float_card(cls, ic, big, small):
    return f'<div class="float-card {cls}"><span class="ic">{icon(ic)}</span><div><b>{esc(big)}</b><small>{esc(small)}</small></div></div>'

def svc_card(s, detail=False, reveal=True):
    r = " data-reveal" if reveal else ""
    if detail:
        bl = "".join(f'<li>{icon("check")}<span>{esc(b)}</span></li>' for b in s["bullets"])
        rel = "".join(f'<a class="chip" href="services.html#{r_}">{esc(SVC[r_]["title"])}</a>' for r_ in s["related"])
        return f'''<article class="svc detail" id="{s["slug"]}"{r}>
  <span class="svc__ic">{icon(s["icon"])}</span><h3>{esc(s["title"])}</h3><p>{esc(s["desc"])}</p>
  <ul>{bl}</ul><p style="margin:10px 0 0;font-size:14px"><strong>Ideal for:</strong> {esc(s["ideal"])}</p>
  <a class="more" href="contact.html?service={esc(s["title"]).replace(" ", "%20").replace("&amp;", "%26")}">Enquire about this service {icon("arrow-right")}</a>
  <div class="anchor-nav" style="margin:14px 0 0;gap:6px"><span style="font-size:12px;font-weight:700;color:var(--muted);align-self:center">Related:</span>{rel}</div>
</article>'''
    return f'''<a class="svc" href="services.html#{s["slug"]}"{r}>
  <span class="svc__ic">{icon(s["icon"])}</span><h3>{esc(s["title"])}</h3><p>{esc(s["desc"])}</p>
  <span class="more">Learn more {icon("arrow-right")}</span></a>'''

def t_card(t, reveal=True):
    ini, name, role, text = t
    stars = icon("star") * 5
    r = " data-reveal" if reveal else ""
    return f'''<figure class="t-card"{r} style="margin:0"><span class="q" aria-hidden="true">“</span><div class="stars" role="img" aria-label="5 out of 5 stars">{stars}</div>
<blockquote style="margin:0"><p>{esc(text)}</p></blockquote>
<figcaption class="t-who"><span class="avatar" aria-hidden="true">{ini}</span><div><b>{esc(name)}</b><small>{esc(role)}</small></div></figcaption></figure>'''

def carousel(items):
    slides = "".join(f'<div class="carousel__slide">{t_card(t, reveal=False)}</div>' for t in items)
    return f'''<div class="carousel" data-carousel aria-roledescription="carousel" aria-label="Client testimonials">
  <div class="carousel__track" tabindex="0">{slides}</div>
  <div class="carousel__ctrl"><button class="carousel__btn" data-prev type="button" aria-label="Previous testimonial">{icon("chevron-left")}</button><div class="dots"></div><button class="carousel__btn" data-next type="button" aria-label="Next testimonial">{icon("chevron-right")}</button></div>
</div>'''

def section_head(eyebrow, title, lead="", center=True):
    c = " center" if center else ""
    return f'<div class="section-head{c}" data-reveal><span class="eyebrow">{esc(eyebrow)}</span><h2 class="h2">{title}</h2>{f"<p class=lead>{lead}</p>" if lead else ""}</div>'

def cta_block(title, text, buttons):
    return f'<section class="cta-wrap"><div class="container"><div class="cta" data-reveal><h2 class="h2">{title}</h2><p>{text}</p><div class="row">{buttons}</div></div></div></section>'

def head(title, desc, path, theme="corp", og="assets/img/og-shree.png", extra_ld=None):
    url = SITE + ("/" if path == "index.html" else "/" + path)
    ld = [{
        "@context": "https://schema.org", "@type": "Organization", "name": "Shree Digitax Solutions", "url": SITE + "/",
        "logo": SITE + "/assets/img/shree-digitax-logo.png", "email": EMAIL, "telephone": "+917030827708",
        "areaServed": "IN",
        "contactPoint": [{"@type": "ContactPoint", "telephone": "+917030827708", "email": EMAIL, "contactType": "customer service", "areaServed": "IN", "availableLanguage": ["English", "Hindi", "Marathi"]}],
    }]
    if extra_ld: ld += extra_ld
    ld_json = "".join(f'<script type="application/ld+json">{json.dumps(o, ensure_ascii=False)}</script>' for o in ld)
    return f'''<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">
<meta name="theme-color" content="{'#073B8C' if theme == 'vc' else '#761D2B'}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Shree Digitax Solutions">
<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{SITE}/{og}"><meta property="og:locale" content="en_IN">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="assets/img/favicon.png">
<link rel="apple-touch-icon" href="assets/img/favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="assets/css/main.css">
<script>document.documentElement.classList.add('js')</script>
{ld_json}
</head>'''

def header(active, theme="corp"):
    links = "".join(f'<li><a href="{h}"{" aria-current=\"page\"" if h == active else ""}>{l}</a></li>' for h, l in NAV)
    dlinks = "".join(f'<a href="{h}"{" aria-current=\"page\"" if h == active else ""}>{l}</a>' for h, l in NAV)
    return f'''<body class="{'theme-vc' if theme == 'vc' else 'theme-corp'}">
<a class="skip" href="#main">Skip to content</a>
<div class="page-fade" aria-hidden="true"></div><div class="scroll-progress" aria-hidden="true"></div>
<header class="site-header"><div class="container nav">
  <a class="brand" href="index.html" aria-label="Shree Digitax Solutions — home">
    <img src="assets/img/shree-digitax-sun-320.webp" width="64" height="44" alt="">
    <span class="brand__txt"><span class="brand__name">Shree <b>Digitax</b> Solutions</span><span class="brand__sub">Tax · Compliance · Technology</span></span>
  </a>
  <nav aria-label="Primary"><ul class="nav__links">{links.replace('<li><a href="contact.html"', '<li class="x"><a href="contact.html"')}
    <li class="nav__login"><a class="login-link" href="{PORTAL_URL}/login" rel="noopener">Partner Login</a></li>
    <li><a class="btn btn--primary" href="contact.html">Get a Free Consultation</a></li></ul></nav>
  <button class="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="drawer"><span></span><span></span><span></span></button>
</div></header>
<div class="drawer-scrim"></div>
<aside class="drawer" id="drawer" aria-label="Mobile menu">{dlinks}<a href="{PORTAL_URL}/login" rel="noopener">Partner Login</a><a class="btn btn--primary" href="contact.html">Get a Free Consultation</a></aside>
<main id="main">'''

def footer(extra_scripts=""):
    svc = "".join(f'<li><a href="services.html#{s["slug"]}">{esc(s["title"])}</a></li>' for s in SERVICES[:6])
    nav = "".join(f'<li><a href="{h}">{l}</a></li>' for h, l in NAV)
    return f'''</main>
<footer class="footer"><div class="container">
  <div class="footer__grid">
    <div class="footer__brand"><img class="sun" src="assets/img/shree-digitax-sun-320.webp" alt="" width="80" height="55" loading="lazy">
      <h4 style="margin-bottom:10px">Shree Digitax Solutions</h4><p>Taxation, accounting, compliance and innovative business technology — delivered digitally across India.</p>
      <a class="vc-foot" href="products.html" aria-label="Vouchacloud ERP"><img src="assets/img/vouchacloud-erp-logo-transparent.webp" alt="Vouchacloud ERP" width="78" height="44" loading="lazy"></a></div>
    <div><h4>Explore</h4><ul>{nav}</ul></div>
    <div><h4>Services</h4><ul>{svc}<li><a href="services.html">All services →</a></li></ul></div>
    <div><h4>Contact</h4><ul>
      <li><a href="{WA('Hello Shree Digitax Solutions, I would like a free consultation.')}" rel="noopener" target="_blank">{PHONE_DISPLAY} (Call / WhatsApp)</a></li>
      <li><a href="mailto:{EMAIL}">{EMAIL}</a></li><li>{HOURS}</li><li><a href="{SITE}/">shreedigitax.com</a></li></ul></div>
    <div><h4>Partners</h4><ul><li><a href="revenue-sharing-program.html" data-track="become-partner" data-track-label="footer-link">Become a Partner</a></li><li><a href="{PORTAL_URL}/login" rel="noopener">Partner Login</a></li><li><a href="partnership-terms.html">Partnership Terms</a></li><li><a href="privacy-policy.html">Privacy Policy</a></li><li><button type="button" class="linklike" data-consent-open>Privacy settings</button></li></ul></div>
  </div>
  <div class="footer__bar"><span>© 2026 Shree Digitax Solutions. All rights reserved.</span><span>Vouchacloud ERP is a product launched by Shree Digitax Solutions.</span></div>
</div></footer>
<div class="fab">
  <a class="em" href="mailto:{EMAIL}?subject=Enquiry%20%E2%80%94%20Shree%20Digitax%20Solutions" aria-label="Send an email">{icon("mail")}</a>
  <a class="wa" href="{WA('Hello Shree Digitax Solutions, I would like a free consultation.')}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">{icon("message-circle")}</a>
</div>
<script src="assets/js/config.js"></script>
<script src="assets/vendor/gsap.min.js"></script>
<script src="assets/vendor/ScrollTrigger.min.js"></script>
<script src="assets/js/main.js"></script>
<script src="assets/js/track.js" defer></script>
{extra_scripts}
</body></html>'''

def enquiry_form(kind):
    """kind: 'general' | 'product'. Fields differ; spam protection = honeypot + min-fill-time."""
    hp = '<div class="hp" aria-hidden="true"><label>Leave this empty<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>'
    sid = uid("f")
    if kind == "product":
        opts = "".join(f"<option>{o}</option>" for o in ["Request a demo", "Product information", "Pricing & plans", "Implementation / onboarding", "Other"])
        return f'''<form data-enquiry="product" novalidate>
 <div class="row2"><div class="field"><label for="{sid}n">Name *</label><input id="{sid}n" name="name" required autocomplete="name"><span class="err"></span></div>
 <div class="field"><label for="{sid}b">Business name *</label><input id="{sid}b" name="business_name" required autocomplete="organization"><span class="err"></span></div></div>
 <div class="row2"><div class="field"><label for="{sid}p">Phone number *</label><input id="{sid}p" name="phone" type="tel" required autocomplete="tel" inputmode="tel" placeholder="98XXXXXXXX"><span class="err"></span></div>
 <div class="field"><label for="{sid}e">Email *</label><input id="{sid}e" name="email" type="email" required autocomplete="email"><span class="err"></span></div></div>
 <div class="field"><label for="{sid}r">Requirement *</label><select id="{sid}r" name="requirement" required><option value="">Select your requirement</option>{opts}</select><span class="err"></span></div>
 <div class="field"><label for="{sid}m">Message</label><textarea id="{sid}m" name="message" placeholder="Tell us about your business and what you want to manage better."></textarea></div>
 {hp}<button class="btn btn--vc" type="submit" style="width:100%">Get Started with Vouchacloud ERP {icon("arrow-right")}</button></form>
<div class="form-status" aria-live="polite"></div>
<p class="form-note">Your enquiry opens in WhatsApp pre-filled for our team{{NOTE}}. We never sell your details.</p>'''
    opts = "".join(f"<option>{esc(s['title'])}</option>" for s in SERVICES) + "<option>Other / General enquiry</option>"
    return f'''<form data-enquiry="general" novalidate>
 <div class="row2"><div class="field"><label for="{sid}n">Full name *</label><input id="{sid}n" name="name" required autocomplete="name"><span class="err"></span></div>
 <div class="field"><label for="{sid}p">Phone number *</label><input id="{sid}p" name="phone" type="tel" required autocomplete="tel" inputmode="tel" placeholder="98XXXXXXXX"><span class="err"></span></div></div>
 <div class="field"><label for="{sid}e">Email</label><input id="{sid}e" name="email" type="email" autocomplete="email"><span class="err"></span></div>
 <div class="field"><label for="{sid}s">Service required *</label><select id="{sid}s" name="service" required><option value="">Select a service</option>{opts}</select><span class="err"></span></div>
 <div class="field"><label for="{sid}m">Message</label><textarea id="{sid}m" name="message" placeholder="Briefly describe your requirement…"></textarea></div>
 {hp}<button class="btn btn--primary" type="submit" style="width:100%">Submit enquiry {icon("arrow-right")}</button></form>
<div class="form-status" aria-live="polite"></div>
<p class="form-note">Your enquiry opens in WhatsApp pre-filled for our team{{NOTE}}. We respond {HOURS}.</p>'''

def write(name, content):
    note = " (or is emailed directly once a form endpoint is configured)"
    (ROOT / name).write_text(content.replace("{NOTE}", note), encoding="utf-8")
    print("wrote", name)

# ================================================================= PAGES
def build_index():
    hero = f'''<section class="hero"><div class="container hero__grid">
  <div class="hero__copy">
    <span class="hero__badge"><i></i>Taxation · Accounting · Compliance · Technology</span>
    <h1 class="h-display"><span class="split-line"><span>Empowering Businesses</span></span><span class="split-line"><span>with Smarter <span class="grad-text">Financial</span></span></span><span class="split-line"><span>&amp; <span class="grad-text">Digital</span> Solutions.</span></span></h1>
    <p class="lead">Your trusted partner for taxation, accounting, compliance and innovative business technology. We simplify complexities and empower businesses to grow with confidence.</p>
    <div class="hero__cta"><a class="btn btn--primary" href="services.html">Explore Our Services {icon("arrow-right")}</a><a class="btn btn--ghost" href="products.html">Discover Vouchacloud ERP</a></div>
  </div>
  <div class="hero__visual"><div class="orb orb--1" data-parallax="30"></div><div class="orb orb--2" data-parallax="-20"></div>
    {dashboard()}
    {float_card("fc-1", "circle-check", "Returns on track", "Illustrative status")}
    {float_card("fc-2", "trending-up", "Smarter reporting", "Illustrative insight")}
    {float_card("fc-3", "shield-check", "Secure & confidential", "Digital-first process")}
  </div></div></section>'''
    trust = f'''<section class="trust" aria-label="Company at a glance"><div class="container"><div class="trust__grid" data-stagger>
  <div class="trust__item" data-reveal><div class="trust__num"><span data-count="9" data-suffix="+" style="color:#fff">9+</span></div><div class="trust__lbl">Years of experience</div></div>
  <div class="trust__item" data-reveal><div class="trust__num"><span data-count="9" style="color:#fff">9</span></div><div class="trust__lbl">Core compliance services</div></div>
  <div class="trust__item" data-reveal><div class="trust__num"><span data-count="2" style="color:#fff">2</span><span> hrs</span></div><div class="trust__lbl">Typical response time (business hours)</div></div>
  <div class="trust__item" data-reveal><div class="trust__num">Pan‑India</div><div class="trust__lbl">Service reach, fully digital</div></div>
</div><p class="trust__note">As stated by Shree Digitax Solutions.</p></div></section>'''
    services = f'''<section class="section"><div class="container">
  {section_head("What we do", "Services built around <span class='grad-text'>your compliance</span> and growth", "Nine specialised services for individuals, MSMEs and startups — delivered digitally, with precision.")}
  <div class="grid grid-3" data-stagger>{"".join(svc_card(s) for s in SERVICES)}</div>
  <p style="text-align:center;margin-top:40px" data-reveal><a class="btn btn--ghost" href="services.html">View all service details {icon("arrow-right")}</a></p></div></section>'''
    vc = f'''<section class="section vc-band" id="vouchacloud"><div class="container split">
  <div data-reveal><span class="eyebrow">Our flagship product</span>
    <div class="logo-card"><img src="assets/img/vouchacloud-erp-logo-1400.webp" width="1400" height="798" alt="Vouchacloud ERP — Automate Today. Grow Tomorrow." loading="lazy"></div>
    <h2 class="h2">Meet Vouchacloud ERP – Smarter Business Management Starts Here.</h2>
    <p class="lead">Introduced by Shree Digitax Solutions, Vouchacloud ERP represents our commitment to helping businesses embrace smarter digital operations.</p>
    <ul class="checks" style="margin-top:22px">
      <li>{icon("circle-check")}<span>Launched by Shree Digitax Solutions — the team behind your tax and compliance.</span></li>
      <li>{icon("circle-check")}<span>Built around one idea: <em>Automate Today. Grow Tomorrow.</em></span></li>
      <li>{icon("circle-check")}<span>Request a guided demo and see how it fits your business.</span></li></ul>
    <div class="hero__cta"><a class="btn btn--vc" href="products.html">Explore Product {icon("arrow-right")}</a><a class="btn btn--vc-ghost" href="products.html#enquiry">Product Enquiry</a></div></div>
  <div data-reveal style="position:relative"><div class="orb orb--1" style="opacity:.35"></div>
    {dashboard("Vouchacloud", "ERP overview", nav=[("layout-dashboard","Dashboard",True),("receipt","Vouchers",False),("chart-column","Analytics",False),("file-chart-column","Reports",False),("settings","Settings",False)], kpis=[("Revenue","₹ 12.6L","+9%"),("Expenses","₹ 7.1L","−3%"),("Open items","8","this week")], rows=[("Invoice review","Today","wait","Open"),("Month-end close","28 Mar","wait","Planned"),("Bank sync","Daily","ok","Active"),("Report pack","01 Apr","ok","Ready")], tag="Illustrative UI concept · sample data")}
    <span class="note-chip">{icon("info")} Interface shown is an illustrative concept, not a feature list.</span></div>
</div></section>'''
    why = f'''<section class="section section--grey"><div class="container">
  {section_head("Why choose us", "Expertise you can <span class='grad-text'>rely on</span>", "Genuine strengths that clients notice from the very first conversation.")}
  <div class="grid grid-3" data-stagger>{"".join(f'<div class="why" data-reveal><span class="ic">{icon(i)}</span><div><h3>{esc(t)}</h3><p>{esc(d)}</p></div></div>' for i, t, d in WHY)}</div></div></section>'''
    testi = f'''<section class="section"><div class="container">
  {section_head("Testimonials", "What our <span class='grad-text'>clients</span> say")}
  <div data-reveal>{carousel(TESTIMONIALS)}</div>
  <p style="text-align:center;margin-top:20px"><a class="btn btn--ghost btn--sm" href="testimonials.html">Read all testimonials</a></p></div></section>'''
    cta = cta_block("Let’s Build a Smarter Business Together.", "Speak to our experts about taxation, compliance or Vouchacloud ERP — your first consultation is complimentary.",
        f'<a class="btn btn--light" href="contact.html">Talk to Our Experts</a><a class="btn btn--outline-light" href="products.html">Explore Vouchacloud ERP</a>')
    ld = [{"@context": "https://schema.org", "@type": "ProfessionalService", "name": "Shree Digitax Solutions", "url": SITE + "/", "image": SITE + "/assets/img/shree-digitax-logo.png",
           "telephone": "+917030827708", "email": EMAIL, "areaServed": "IN", "openingHours": "Mo-Sa 09:00-19:00",
           "description": "Taxation, accounting, GST, income tax, TDS and compliance services, plus the Vouchacloud ERP software product."}]
    write("index.html", head("Shree Digitax Solutions — Tax, Compliance & Business Technology | Vouchacloud ERP",
        "Taxation, accounting and compliance services across India, and the makers of Vouchacloud ERP. GST, ITR, TDS refund, MSME, Shop Act, startup advisory and more.", "index.html", extra_ld=ld)
        + header("index.html") + hero + trust + services + vc + why + testi + cta + footer())

def build_about():
    hero = f'''<section class="page-hero"><div class="container"><div class="crumbs"><a href="index.html">Home</a> / About Us</div>
  <span class="eyebrow">About Us</span><h1 class="h-display" style="max-width:16ch">Financial expertise, <span class="grad-text">digitally delivered.</span></h1>
  <p class="lead">Building long-term partnerships through expertise, integrity and a commitment to your financial well-being.</p></div></section>'''
    intro = f'''<section class="section"><div class="container split">
  <div data-reveal><div class="logo-stage"><img src="assets/img/shree-digitax-logo.webp" width="1495" height="956" alt="Shree Digitax Solutions logo" loading="lazy"></div></div>
  <div data-stagger><span class="eyebrow" data-reveal>Company introduction</span><h2 class="h2" data-reveal>Your trusted partner in <span class="grad-text">tax &amp; compliance</span></h2>
    <p data-reveal><strong>Shree Digitax Solutions</strong> is a full-service tax and compliance consultancy serving individuals, MSMEs and startups across India, now extending into business technology with Vouchacloud ERP.</p>
    <p data-reveal>Our team of experienced chartered accountants, tax professionals and legal advisors brings deep knowledge of Indian tax law, the GST framework and corporate compliance — ensuring every client receives timely, accurate and personalised service.</p>
    <p data-reveal>We believe compliance should empower your business, not slow it down. With a paperless process, real-time updates and a dedicated support team, we handle the regulatory complexity so you can focus on growth.</p></div></div></section>'''
    story = f'''<section class="section section--grey"><div class="container">
  {section_head("Our story", "Making compliance <span class='grad-text'>accessible and stress-free</span>", "Shree Digitax Solutions was founded with a simple mission — to make regulatory compliance accessible, and to combine professional expertise with a fully digital delivery model.")}
  <div class="grid grid-2" data-stagger>
   <div class="pillar" data-reveal><h3>Our Mission</h3><p>Simplify tax and compliance for every Indian business and professional.</p></div>
   <div class="pillar" data-reveal><h3>Our Vision</h3><p>To be India’s most trusted digital compliance partner.</p></div></div></div></section>'''
    values = f'''<section class="section"><div class="container">{section_head("Core values", "The principles behind <span class='grad-text'>every filing</span>", "Guiding every interaction, every filing and every client relationship.")}
  <div class="grid grid-3" data-stagger>{"".join(f'<div class="why" data-reveal><span class="ic">{icon(i)}</span><div><h3>{esc(t)}</h3><p>{esc(d)}</p></div></div>' for i, t, d in VALUES)}</div></div></section>'''
    expertise = f'''<section class="section section--grey"><div class="container split">
  <div data-stagger><span class="eyebrow" data-reveal>Expertise</span><h2 class="h2" data-reveal>Nine services, <span class="grad-text">one accountable partner</span></h2>
   <p class="lead" data-reveal>From GST and income tax to licences, registrations, startup advisory and process design.</p>
   <div class="anchor-nav" style="margin-top:22px" data-reveal>{"".join(f'<a class="chip" href="services.html#{s["slug"]}">{esc(s["title"])}</a>' for s in SERVICES)}</div></div>
  <div class="timeline" data-stagger>
    <div class="step" data-reveal><div><h3>Business philosophy</h3><p>Compliance should empower your business, not slow it down.</p></div></div>
    <div class="step" data-reveal><div><h3>Paperless by design</h3><p>100% digital, paperless and accessible from anywhere in India.</p></div></div>
    <div class="step" data-reveal><div><h3>Client-first approach</h3><p>Integrity, accuracy, transparency — every client treated as a long-term partner.</p></div></div></div></div></section>'''
    why = f'''<section class="section"><div class="container">{section_head("Why clients choose us", "Six reasons clients <span class='grad-text'>stay with us</span>")}
  <div class="grid grid-3" data-stagger>{"".join(f'<div class="why" data-reveal><span class="ic">{icon(i)}</span><div><h3>{esc(t)}</h3><p>{esc(d)}</p></div></div>' for i, t, d in WHY)}</div></div></section>'''
    vc = f'''<section class="section vc-band"><div class="container split">
  <div data-reveal><span class="eyebrow">Innovation story</span><h2 class="h2">From compliance partner to software maker.</h2>
   <p class="lead">Years of helping businesses stay accurate and compliant led Shree Digitax Solutions to launch Vouchacloud ERP — our commitment to helping businesses embrace smarter digital operations.</p>
   <div class="hero__cta" style="margin-top:26px"><a class="btn btn--vc" href="products.html">Discover Vouchacloud ERP {icon("arrow-right")}</a></div></div>
  <div data-reveal style="text-align:center"><div class="logo-card" style="margin:0"><img src="assets/img/vouchacloud-erp-logo-1400.webp" width="1400" height="798" alt="Vouchacloud ERP logo" loading="lazy"></div></div></div></section>'''
    cta = cta_block("Let’s talk about your business.", "Your first consultation is always complimentary.", '<a class="btn btn--light" href="contact.html">Talk to Our Experts</a><a class="btn btn--outline-light" href="services.html">View Services</a>')
    write("about.html", head("About Us — Shree Digitax Solutions | Tax, Compliance & Technology", "Learn about Shree Digitax Solutions — a professional tax, compliance and technology solutions provider and the team behind Vouchacloud ERP.", "about.html")
        + header("about.html") + hero + intro + story + values + expertise + why + vc + cta + footer())

def build_services():
    hero = f'''<section class="page-hero"><div class="container"><div class="crumbs"><a href="index.html">Home</a> / Services</div>
  <span class="eyebrow">Our services</span><h1 class="h-display" style="max-width:15ch">Professional services, <span class="grad-text">delivered digitally.</span></h1>
  <p class="lead">Nine specialised compliance and advisory services — delivered digitally, with precision and care.</p></div></section>'''
    body = f'''<section class="section"><div class="container">
  <nav class="anchor-nav" aria-label="Jump to a service" data-reveal>{"".join(f'<a class="chip" href="#{s["slug"]}">{esc(s["title"])}</a>' for s in SERVICES)}</nav>
  <div class="grid grid-2" data-stagger>{"".join(svc_card(s, detail=True) for s in SERVICES)}</div></div></section>'''
    cta = cta_block("Not sure which service you need? Ask us — it’s free.", "Our experts will guide you to the right solution. Your first consultation is always complimentary.",
        f'<a class="btn btn--light" href="contact.html">Send an Enquiry</a><a class="btn btn--outline-light" href="{WA("Hello Shree Digitax, I need help choosing the right service.")}" target="_blank" rel="noopener">{icon("message-circle")} WhatsApp Us</a>')
    write("services.html", head("Tax & Compliance Services — GST, ITR, TDS, MSME | Shree Digitax Solutions", "GST compliance, income tax returns, TDS refund, MSME registration, Shop Act licence, rent agreements, PAN/TAN, startup consultation and SOP implementation.", "services.html")
        + header("services.html") + hero + body + cta + footer())

def build_products():
    nav = [("layout-dashboard", "Dashboard", True), ("receipt", "Vouchers", False), ("chart-column", "Analytics", False), ("file-chart-column", "Reports", False), ("users", "Parties", False), ("settings", "Settings", False)]
    hero = f'''<section class="hero"><div class="container hero__grid">
  <div class="hero__copy"><div class="crumbs"><a href="index.html">Home</a> / Products / Vouchacloud ERP</div>
    <div class="logo-card" style="padding:14px 22px;box-shadow:var(--shadow);border:1px solid var(--line)"><img src="assets/img/vouchacloud-erp-logo-1400.webp" width="1400" height="798" alt="Vouchacloud ERP — Automate Today. Grow Tomorrow." fetchpriority="high"></div>
    <h1 class="h-display" style="font-size:clamp(34px,4.6vw,60px)"><span class="split-line"><span>One Powerful Platform.</span></span><span class="split-line"><span><span class="grad-text">Smarter Business Management.</span></span></span></h1>
    <p class="lead">Discover Vouchacloud ERP, launched by Shree Digitax Solutions, designed to bring smarter digital business management within reach.</p>
    <div class="hero__cta"><a class="btn btn--primary" href="#enquiry">Enquire About Vouchacloud ERP {icon("arrow-right")}</a><a class="btn btn--ghost" href="#enquiry" data-demo>Request a Demo</a></div></div>
  <div class="hero__visual"><div class="orb orb--1" data-parallax="30"></div><div class="orb orb--2" data-parallax="-20"></div>
    {dashboard("Vouchacloud", "ERP overview", nav=nav, kpis=[("Revenue","₹ 12.6L","+9%"),("Expenses","₹ 7.1L","−3%"),("Open items","8","this week")], rows=[("Invoice review","Today","wait","Open"),("Month-end close","28 Mar","wait","Planned"),("Bank sync","Daily","ok","Active"),("Report pack","01 Apr","ok","Ready")], tag="Illustrative UI concept · sample data")}
    {float_card("fc-1", "chart-column", "Business analytics", "Concept widget")}
    {float_card("fc-2", "file-chart-column", "Reports", "Concept widget")}</div></div></section>'''
    intro = f'''<section class="section"><div class="container">
  {section_head("Product introduction", "What is <span class='grad-text'>Vouchacloud ERP?</span>", "Vouchacloud ERP is a business management software product launched by Shree Digitax Solutions.")}
  <div class="grid grid-2" data-stagger>
   <div class="why" data-reveal><span class="ic">{icon("briefcase")}</span><div><h3>What it is</h3><p>An ERP product from Shree Digitax Solutions — “Automate Today. Grow Tomorrow.” is the idea behind it.</p></div></div>
   <div class="why" data-reveal><span class="ic">{icon("users")}</span><div><h3>Who it is for</h3><p>Businesses that want smarter digital operations and a clearer view of how they are running.</p></div></div>
   <div class="why" data-reveal><span class="ic">{icon("layout-dashboard")}</span><div><h3>How it supports management</h3><p>By bringing business management together in one platform — we walk you through exactly how during a demo.</p></div></div>
   <div class="why" data-reveal><span class="ic">{icon("lightbulb")}</span><div><h3>Why we launched it</h3><p>Our commitment to helping businesses embrace smarter digital operations, built on years of accounting and compliance work.</p></div></div></div></div></section>'''
    ui = f'''<section class="section section--grey"><div class="container">
  {section_head("Interface concept", "A clear, modern <span class='grad-text'>workspace</span>", "Illustrative screens showing the kind of dashboard, analytics and reporting experience we are designing around.")}
  <div class="grid grid-3" data-stagger>
   <div class="form-card" data-reveal style="padding:22px"><h3 style="font-size:18px">Dashboard overview</h3>{dashboard("Vouchacloud","Dashboard",nav=nav,compact=True,tag="Illustrative · sample data")}</div>
   <div class="form-card" data-reveal style="padding:22px"><h3 style="font-size:18px">Business analytics</h3>{dashboard("Vouchacloud","Analytics",nav=nav,kpis=[("Growth","+9%","MoM"),("Margin","—","sample"),("Orders","—","sample")],compact=True,tag="Illustrative · sample data")}</div>
   <div class="form-card" data-reveal style="padding:22px"><h3 style="font-size:18px">Reports interface</h3>{dashboard("Vouchacloud","Reports",nav=nav,rows=[("Summary pack","Ready","ok","Ready"),("Party report","Draft","wait","Draft"),("Period close","Planned","wait","Planned"),("Archive","—","ok","Done")],compact=True,tag="Illustrative · sample data")}</div>
  </div><p style="text-align:center;margin-top:28px;color:var(--muted)" data-reveal><span class="note-chip dark">{icon("info")} These are illustrative UI concepts with sample data. The full capability list is shared during your demo.</span></p></div></section>'''
    expect = f'''<section class="section"><div class="container">
  {section_head("Getting started", "From first enquiry to <span class='grad-text'>guided demo</span>", "A simple, personal process backed by the Shree Digitax team.")}
  <div class="timeline" style="max-width:760px;margin-inline:auto" data-stagger>
   <div class="step" data-reveal><div><h3>Tell us your requirement</h3><p>Share your business details and what you want to manage better using the form below, WhatsApp or email.</p></div></div>
   <div class="step" data-reveal><div><h3>We get back to you</h3><p>Our team responds during business hours ({HOURS}) to understand your needs.</p></div></div>
   <div class="step" data-reveal><div><h3>See it in a guided demo</h3><p>We walk you through Vouchacloud ERP and answer your questions about capabilities, fit and next steps.</p></div></div></div></div></section>'''
    enq = f'''<section class="section vc-band" id="enquiry"><div class="container split" style="align-items:start">
  <div data-reveal><span class="eyebrow">Product enquiry</span><h2 class="h2">Get Started with Vouchacloud ERP.</h2>
   <p class="lead">Tell us about your business. We’ll help you understand how Vouchacloud ERP can fit.</p>
   <ul class="checks" style="margin-top:24px"><li>{icon("phone")}<span><a href="{WA('Hello Shree Digitax, I would like to know about Vouchacloud ERP.')}" target="_blank" rel="noopener" style="text-decoration:none">{PHONE_DISPLAY}</a> — call / WhatsApp</span></li>
   <li>{icon("mail")}<span><a href="mailto:{EMAIL}?subject=Vouchacloud%20ERP%20enquiry" style="text-decoration:none">{EMAIL}</a></span></li><li>{icon("clock")}<span>{HOURS}</span></li></ul></div>
  <div class="form-card" data-reveal style="color:var(--ink)"><h3>Vouchacloud ERP enquiry</h3>{enquiry_form("product")}</div></div></section>'''
    cta = cta_block("One powerful platform. Smarter business management.", "Launched by Shree Digitax Solutions. Start with a conversation.", '<a class="btn btn--light" href="#enquiry">Request a Demo</a><a class="btn btn--outline-light" href="contact.html">Talk to Our Experts</a>')
    ld = [{"@context": "https://schema.org", "@type": "SoftwareApplication", "name": "Vouchacloud ERP", "applicationCategory": "BusinessApplication", "operatingSystem": "Web",
           "description": "Vouchacloud ERP is a business management software product launched by Shree Digitax Solutions.",
           "image": SITE + "/assets/img/vouchacloud-erp-logo-1400.png", "publisher": {"@type": "Organization", "name": "Shree Digitax Solutions", "url": SITE + "/"}}]
    write("products.html", head("Vouchacloud ERP — Smarter Business Management | Shree Digitax Solutions", "Vouchacloud ERP, launched by Shree Digitax Solutions — one powerful platform for smarter business management. Request a demo or product enquiry.", "products.html", theme="vc", og="assets/img/og-vouchacloud.png", extra_ld=ld)
        + header("products.html", "vc") + hero + intro + ui + expect + enq + cta + footer())

def build_testimonials():
    hero = f'''<section class="page-hero"><div class="container"><div class="crumbs"><a href="index.html">Home</a> / Testimonials</div>
  <span class="eyebrow">Client voices</span><h1 class="h-display" style="max-width:14ch">What our <span class="grad-text">clients say.</span></h1>
  <p class="lead">Experiences from individuals, business owners and entrepreneurs we have worked with.</p></div></section>'''
    feat = f'''<section class="section"><div class="container">{section_head("Featured", "In their <span class='grad-text'>own words</span>")}<div data-reveal>{carousel(TESTIMONIALS[:4])}</div></div></section>'''
    grid = f'''<section class="section section--grey"><div class="container">{section_head("More reviews", "More client <span class='grad-text'>experiences</span>")}
  <div class="grid grid-3" data-stagger>{"".join(t_card(t) for t in TESTIMONIALS[4:])}</div></div></section>'''
    cta = cta_block("Ready to experience the Digitax difference?", "Your first consultation is always complimentary.", f'<a class="btn btn--light" href="contact.html">Send an Enquiry</a><a class="btn btn--outline-light" href="{WA("Hello Shree Digitax Solutions, I would like a free consultation.")}" target="_blank" rel="noopener">{icon("message-circle")} Chat on WhatsApp</a>')
    write("testimonials.html", head("Client Testimonials | Shree Digitax Solutions", "Read what clients say about Shree Digitax Solutions’ GST, income tax, TDS refund, MSME, Shop Act and compliance services.", "testimonials.html")
        + header("testimonials.html") + hero + feat + grid + cta + footer())

def build_contact():
    hero = f'''<section class="page-hero"><div class="container"><div class="crumbs"><a href="index.html">Home</a> / Contact Us</div>
  <span class="eyebrow">Contact us</span><h1 class="h-display" style="max-width:14ch">Let’s start a <span class="grad-text">conversation.</span></h1>
  <p class="lead">Speak to our experts today — your first consultation is always complimentary. We typically respond within 2 hours during business hours.</p></div></section>'''
    body = f'''<section class="section"><div class="container grid contact-grid">
  <div class="contact-list" data-stagger>
    <a class="c-item" data-reveal href="{WA('Hello Shree Digitax Solutions, I would like a free consultation.')}" target="_blank" rel="noopener"><span class="ic">{icon("message-circle")}</span><div><small>Call / WhatsApp</small><b>{PHONE_DISPLAY}</b></div></a>
    <a class="c-item" data-reveal href="mailto:{EMAIL}"><span class="ic">{icon("mail")}</span><div><small>Email</small><b>{EMAIL}</b></div></a>
    <div class="c-item" data-reveal><span class="ic">{icon("clock")}</span><div><small>Business timings</small><b>{HOURS}</b></div></div>
    <a class="c-item" data-reveal href="{SITE}/"><span class="ic">{icon("globe")}</span><div><small>Website</small><b>shreedigitax.com</b></div></a>
    <div data-reveal style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px"><a class="btn btn--wa" href="{WA('Hello Shree Digitax Solutions, I would like a free consultation.')}" target="_blank" rel="noopener">{icon("message-circle")} Chat on WhatsApp</a><a class="btn btn--ghost" href="mailto:{EMAIL}">{icon("mail")} Email us</a></div>
  </div>
  <div class="form-card" data-reveal id="enquiry-card" data-tabs>
    <div class="tabs" role="tablist" aria-label="Enquiry type"><button type="button" role="tab" id="tab-gen" aria-selected="true" aria-controls="panel-gen">Services enquiry</button><button type="button" role="tab" id="tab-vc" aria-selected="false" aria-controls="panel-vc">Vouchacloud ERP</button></div>
    <div role="tabpanel" id="panel-gen" aria-labelledby="tab-gen"><h3>Send an enquiry</h3>{enquiry_form("general")}</div>
    <div role="tabpanel" id="panel-vc" aria-labelledby="tab-vc" hidden class="theme-vc"><h3>Vouchacloud ERP enquiry</h3>{enquiry_form("product")}</div>
  </div></div></section>'''
    script = '''<script>(function(){var p=new URLSearchParams(location.search).get('service');if(!p)return;var s=document.querySelector('#panel-gen select[name=service]');if(!s)return;Array.prototype.forEach.call(s.options,function(o){if(o.text===p)s.value=o.text;});})();</script>'''
    ld = [{"@context": "https://schema.org", "@type": "ContactPage", "name": "Contact Shree Digitax Solutions", "url": SITE + "/contact.html"},
          {"@context": "https://schema.org", "@type": "ProfessionalService", "name": "Shree Digitax Solutions", "url": SITE + "/", "telephone": "+917030827708", "email": EMAIL, "areaServed": "IN", "openingHours": "Mo-Sa 09:00-19:00"}]
    write("contact.html", head("Contact Us — Shree Digitax Solutions", "Contact Shree Digitax Solutions for tax, GST, compliance services or a Vouchacloud ERP enquiry. Call/WhatsApp +91 70308 27708, Mon–Sat 9 AM–7 PM.", "contact.html", extra_ld=ld)
        + header("contact.html") + hero + body + cta_block("Prefer to talk right now?", "Message us on WhatsApp and we’ll take it from there.", f'<a class="btn btn--light" href="{WA("Hello Shree Digitax Solutions, I would like a free consultation.")}" target="_blank" rel="noopener">{icon("message-circle")} Chat on WhatsApp</a>')
        + footer().replace("</body></html>", script + "</body></html>"))

def build_seo():
    pages = ["", "about.html", "services.html", "products.html", "revenue-sharing-program.html", "testimonials.html", "contact.html", "privacy-policy.html", "partnership-terms.html"]
    pri = {"": "1.0", "products.html": "0.9", "services.html": "0.9"}
    urls = "".join(f"  <url><loc>{SITE}/{p}</loc><lastmod>2026-11-03</lastmod><priority>{pri.get(p,'0.7')}</priority></url>\n" for p in pages)
    (ROOT / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n')
    (ROOT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n")
    print("wrote sitemap.xml, robots.txt")

if __name__ == "__main__":
    build_index(); build_about(); build_services(); build_products(); build_testimonials(); build_contact()
    import build_partner; build_partner.build_all()
    build_seo()
