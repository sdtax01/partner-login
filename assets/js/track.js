/* Shree Digitax Solutions — first-party, consent-based website analytics.
   - Nothing is collected until the visitor clicks "Accept analytics". "Do Not Track" / Global Privacy Control = treated as declined (no banner, no data).
   - No cookies, no fingerprinting, no IP/UA stored by us, never reads form fields. Random anonymous ids only.
   - Needs window.SDT_CONFIG.apiBase (the Supabase Edge Functions URL). While it is empty this script does nothing at all. */
(function () {
  'use strict';
  var CFG = window.SDT_CONFIG || {};
  if (!CFG.apiBase || CFG.trackingEnabled === false) return;

  var CONSENT_KEY = 'sdt_consent', SID_KEY = 'sdt_sid', VID_KEY = 'sdt_vid', UTM_KEY = 'sdt_utm', REF_KEY = 'sdt_ref';
  var doc = document, loc = window.location;
  var SERVICE_SLUGS = { 'GST Compliance': 'gst', 'Income Tax Returns': 'itr', 'TDS Refund': 'tds', 'MSME Registration': 'msme', 'Shop Act Licence': 'shop',
    'Online Rent Agreement': 'rent', 'PAN / TAN': 'pan', 'Startup Consultation': 'startup', 'SOP Implementation': 'sop' };

  /* ---- safe storage ---- */
  function get(store, k) { try { return window[store].getItem(k); } catch (e) { return null; } }
  function set(store, k, v) { try { window[store].setItem(k, v); } catch (e) { /* storage blocked: fine */ } }
  function del(store, k) { try { window[store].removeItem(k); } catch (e) { /* ignore */ } }

  /* ---- consent ---- */
  var dnt = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.msDoNotTrack === '1' || navigator.globalPrivacyControl === true;
  function consent() { return dnt ? 'denied' : get('localStorage', CONSENT_KEY); }
  function rand() {
    var a = new Uint8Array(16), s = '', i;
    (window.crypto || window.msCrypto).getRandomValues(a);
    for (i = 0; i < a.length; i++) s += ('0' + a[i].toString(16)).slice(-2);
    return s;
  }

  /* ---- session / visitor ids (created only after consent) ---- */
  function ids() {
    var sid = get('sessionStorage', SID_KEY), vid = get('localStorage', VID_KEY);
    if (!sid) { sid = rand(); set('sessionStorage', SID_KEY, sid); }
    if (!vid) { vid = rand(); set('localStorage', VID_KEY, vid); }
    return { s: sid, v: vid };
  }
  function device() { var w = window.innerWidth || 1200; return w < 768 ? 'mobile' : w < 1100 ? 'tablet' : 'desktop'; }
  function path() { var p = loc.pathname.replace(/\/index\.html$/, '/'); return p || '/'; }
  function slugOf(title) { return SERVICE_SLUGS[title] || null; }

  function landing() {                      // referrer + UTM captured once per session, on the first page
    if (get('sessionStorage', REF_KEY) !== null) return JSON.parse(get('sessionStorage', UTM_KEY) || '{}');
    var host = '';
    try { host = doc.referrer ? new URL(doc.referrer).hostname : ''; } catch (e) { host = ''; }
    if (host === loc.hostname) host = '';
    var q = new URLSearchParams(loc.search), u = {};
    ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) { if (q.get(k)) u[k] = q.get(k).slice(0, 80); });
    u.referrer_host = host;
    set('sessionStorage', REF_KEY, '1'); set('sessionStorage', UTM_KEY, JSON.stringify(u));
    return u;
  }

  /* ---- transport ---- */
  function send(event, extra) {
    if (consent() !== 'granted') return;
    var id = ids(), l = landing();
    var body = { session_key: id.s, visitor_key: id.v, event: event, path: path(), device: device(), consent: true,
      referrer_host: l.referrer_host || '', utm_source: l.utm_source, utm_medium: l.utm_medium, utm_campaign: l.utm_campaign };
    if (extra) for (var k in extra) if (extra[k] != null) body[k] = extra[k];
    var json = JSON.stringify(body), url = CFG.apiBase.replace(/\/$/, '') + '/track';
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([json], { type: 'text/plain;charset=UTF-8' }))) return;
    } catch (e) { /* fall through */ }
    try { fetch(url, { method: 'POST', body: json, headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, keepalive: true, mode: 'cors', credentials: 'omit' }).catch(function () {}); } catch (e) { /* ignore */ }
  }

  /* ---- what we measure ---- */
  var started = false, seen = {}, enquiryStarted = false, registrationStarted = false;
  var activeMs = 0, lastTick = 0;
  function once(key, fn) { if (!seen[key]) { seen[key] = 1; fn(); } }

  function startMeasuring() {
    if (started) return; started = true;
    var p = path();
    send('page_view');
    if (/\/contact\.html$/.test(p)) send('contact_opened');
    if (/\/revenue-sharing-program\.html$/.test(p)) send('partner_page_view');
    var q = new URLSearchParams(loc.search).get('service');
    if (q && slugOf(q)) send('cta_click', { service: slugOf(q), cta: 'enquire_link' });

    /* service views on services.html: a service counts as "viewed" after ~1s with half of it on screen */
    var arts = [].slice.call(doc.querySelectorAll('article.svc.detail[id]'));
    if (arts.length && 'IntersectionObserver' in window) {
      var timers = {}, dwell = {}, since = {};
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          var slug = e.target.id;
          if (e.isIntersecting) {
            since[slug] = Date.now();
            timers[slug] = setTimeout(function () { once('sv:' + slug, function () { send('service_view', { service: slug }); }); }, 1000);
          } else {
            clearTimeout(timers[slug]);
            if (since[slug]) { dwell[slug] = (dwell[slug] || 0) + (Date.now() - since[slug]); since[slug] = 0; }
          }
        });
      }, { threshold: 0.5 });
      arts.forEach(function (a) { io.observe(a); });
      window.addEventListener('pagehide', function () {
        arts.forEach(function (a) {
          var s = a.id; if (since[s]) { dwell[s] = (dwell[s] || 0) + (Date.now() - since[s]); since[s] = 0; }
          var sec = Math.round((dwell[s] || 0) / 1000); if (sec >= 3) send('engagement', { service: s, seconds: sec });
        });
      });
    }

    /* page engagement = time the tab is visible */
    lastTick = doc.visibilityState === 'visible' ? Date.now() : 0;
    doc.addEventListener('visibilitychange', function () {
      if (doc.visibilityState === 'hidden') { if (lastTick) activeMs += Date.now() - lastTick; lastTick = 0; flush(); }
      else lastTick = Date.now();
    });
    window.addEventListener('pagehide', flush);
  }
  var flushed = 0;
  function flush() {
    if (lastTick) { activeMs += Date.now() - lastTick; lastTick = Date.now(); }
    var sec = Math.round(activeMs / 1000) - flushed;
    if (sec >= 2) { flushed += sec; send('engagement', { seconds: sec }); }
  }

  /* clicks: WhatsApp / phone / email / "Become a partner" / service cards */
  doc.addEventListener('click', function (e) {
    if (consent() !== 'granted') return;
    var a = e.target.closest ? e.target.closest('a,button') : null; if (!a) return;
    var href = a.getAttribute('href') || '', tag = a.getAttribute('data-track'), art = a.closest('article.svc.detail[id]'), svc = art ? art.id : (a.getAttribute('data-service') || null);
    if (tag === 'become-partner') send('become_partner_click', { cta: (a.getAttribute('data-track-label') || 'cta').slice(0, 40) });
    if (/^https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\//i.test(href)) send('whatsapp_click', { service: svc, cta: (tag || (a.closest('.fab') ? 'floating' : 'link')).slice(0, 40) });
    else if (/^tel:/i.test(href)) send('phone_click', { service: svc });
    else if (/^mailto:/i.test(href)) send('email_click', { service: svc });
    var m = /services\.html#([a-z0-9-]+)$/.exec(href);
    if (m && a.classList.contains('svc')) send('cta_click', { service: m[1], cta: 'service_card' });
  }, true);

  /* forms (events only — field values are never read) */
  doc.addEventListener('focusin', function (e) {
    var f = e.target.closest ? e.target.closest('form') : null; if (!f) return;
    if (f.hasAttribute('data-enquiry') && !enquiryStarted) { enquiryStarted = true; send('enquiry_started'); }
    if (f.id === 'partner-form' && !registrationStarted) { registrationStarted = true; send('registration_started'); }
  });
  doc.addEventListener('sdt:enquiry-submitted', function (e) { var d = e.detail || {}; send('enquiry_submitted', { service: slugOf(d.service) || d.service_slug || null, cta: (d.mode || 'form').slice(0, 40) }); });
  doc.addEventListener('sdt:registration-submitted', function () { send('registration_submitted'); });

  /* ---- consent banner ---- */
  function removeBanner() { var b = doc.getElementById('sdt-consent'); if (b && b.parentNode) b.parentNode.removeChild(b); }
  function decide(v) {
    set('localStorage', CONSENT_KEY, v); removeBanner();
    if (v === 'granted') startMeasuring();
    else { del('localStorage', VID_KEY); del('sessionStorage', SID_KEY); }
  }
  function banner() {
    if (doc.getElementById('sdt-consent')) return;
    var b = doc.createElement('div'); b.id = 'sdt-consent'; b.className = 'consent'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Privacy choices');
    var p = doc.createElement('p');
    p.appendChild(doc.createTextNode('We use privacy-friendly analytics to see which pages and services are useful. No cookies, no personal data, nothing sold. '));
    var a = doc.createElement('a'); a.href = 'privacy-policy.html#analytics'; a.textContent = 'Details'; p.appendChild(a);
    var row = doc.createElement('div'); row.className = 'consent__row';
    var no = doc.createElement('button'); no.type = 'button'; no.className = 'btn btn--ghost btn--sm'; no.textContent = 'Decline';
    var yes = doc.createElement('button'); yes.type = 'button'; yes.className = 'btn btn--primary btn--sm'; yes.textContent = 'Accept analytics';
    no.addEventListener('click', function () { decide('denied'); }); yes.addEventListener('click', function () { decide('granted'); });
    row.appendChild(no); row.appendChild(yes); b.appendChild(p); b.appendChild(row); doc.body.appendChild(b);
  }

  window.SDT = { track: send, consent: consent, openConsent: function () { if (!dnt) banner(); } };
  doc.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[data-consent-open]'); if (t) { e.preventDefault(); window.SDT.openConsent(); } });

  function init() {
    var c = consent();
    if (c === 'granted') startMeasuring();
    else if (c !== 'denied') banner();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})();
