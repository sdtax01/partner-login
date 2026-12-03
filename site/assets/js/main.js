/* Shree Digitax Solutions — shared behaviour (vanilla JS + optional GSAP/ScrollTrigger) */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var CFG = window.SDT_CONFIG || {};
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) root.classList.add('reduced');
  var hasGsap = !!(window.gsap && window.ScrollTrigger) && !reduced;
  if (hasGsap) { gsap.registerPlugin(ScrollTrigger); } else { root.classList.add('no-gsap'); }

  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };

  /* ---------- header, progress, drawer ---------- */
  var header = $('.site-header'), bar = $('.scroll-progress');
  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle('solid', y > 24);
    if (bar) {
      var h = root.scrollHeight - window.innerHeight;
      bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0) + ')';
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  var burger = $('.burger'), drawer = $('.drawer'), scrim = $('.drawer-scrim');
  function setDrawer(open) {
    if (!burger || !drawer) return;
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    drawer.classList.toggle('open', open);
    if (scrim) scrim.classList.toggle('on', open);
    doc.body.style.overflow = open ? 'hidden' : '';
  }
  if (burger) burger.addEventListener('click', function () { setDrawer(burger.getAttribute('aria-expanded') !== 'true'); });
  if (scrim) scrim.addEventListener('click', function () { setDrawer(false); });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') setDrawer(false); });
  window.addEventListener('resize', function () { if (window.innerWidth > 1200) setDrawer(false); });

  /* ---------- page transitions ---------- */
  var fade = $('.page-fade');
  if (fade && !reduced) {
    $$('a[href]').forEach(function (a) {
      var href = a.getAttribute('href');
      if (!href || href.charAt(0) === '#' || /^(mailto:|tel:|https?:|javascript:)/i.test(href) || a.target === '_blank') return;
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault(); setDrawer(false); fade.classList.add('on');
        setTimeout(function () { window.location.href = href; }, 320);
      });
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted) fade.classList.remove('on'); });
  }

  /* ---------- reveal + hero + counters + parallax ---------- */
  function countUp(el) {
    var end = parseFloat(el.getAttribute('data-count')), dec = (el.getAttribute('data-count').split('.')[1] || '').length;
    var suf = el.getAttribute('data-suffix') || '', pre = el.getAttribute('data-prefix') || '';
    if (!hasGsap) { el.textContent = pre + end.toFixed(dec) + suf; return; }
    var o = { v: 0 };
    gsap.to(o, { v: end, duration: 1.8, ease: 'power2.out', onUpdate: function () { el.textContent = pre + o.v.toFixed(dec) + suf; } });
  }
  function markIn(el) { el.classList.add('in'); }

  if (hasGsap) {
    // hero headline: line-by-line mask reveal
    var lines = $$('.split-line > span');
    if (lines.length) {
      gsap.set(lines, { yPercent: 110 });
      gsap.to(lines, { yPercent: 0, duration: 1.1, ease: 'power4.out', stagger: 0.14, delay: 0.15 });
    }
    gsap.from('.hero__copy .hero__badge,.hero__copy .lead,.hero__cta,.page-hero .crumbs,.page-hero .lead,.page-hero .eyebrow', { y: 26, opacity: 0, duration: .9, ease: 'power3.out', stagger: .12, delay: .35 });
    gsap.from('.hero__visual .dash', { y: 60, opacity: 0, scale: .96, duration: 1.2, ease: 'power3.out', delay: .4 });
    gsap.from('.hero__visual .float-card', { y: 30, opacity: 0, duration: .9, ease: 'back.out(1.6)', stagger: .18, delay: 1 });
    $$('.float-card').forEach(function (c, i) {
      gsap.to(c, { y: (i % 2 ? 12 : -12), duration: 2.6 + i * .4, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.4 });
    });

    // staggered scroll reveals
    var groups = new Map();
    $$('[data-reveal]').forEach(function (el) {
      var p = el.closest('[data-stagger]') || el;
      if (!groups.has(p)) groups.set(p, []);
      groups.get(p).push(el);
    });
    groups.forEach(function (els, parent) {
      ScrollTrigger.create({
        trigger: parent, start: 'top 86%', once: true,
        onEnter: function () { gsap.to(els, { opacity: 1, y: 0, duration: .9, ease: 'power3.out', stagger: .09 }); }
      });
    });
    // counters
    $$('[data-count]').forEach(function (el) {
      ScrollTrigger.create({ trigger: el, start: 'top 92%', once: true, onEnter: function () { countUp(el); } });
    });
    // dashboard charts
    $$('.dash').forEach(function (d) { ScrollTrigger.create({ trigger: d, start: 'top 90%', once: true, onEnter: function () { markIn(d); } }); });
    // subtle parallax
    $$('[data-parallax]').forEach(function (el) {
      var amt = parseFloat(el.getAttribute('data-parallax')) || 40;
      gsap.to(el, { y: -amt, ease: 'none', scrollTrigger: { trigger: el.parentElement || el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    // magnetic-ish buttons
    $$('.btn--primary,.btn--vc').forEach(function (b) {
      b.addEventListener('mousemove', function (e) {
        var r = b.getBoundingClientRect();
        gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * .12, y: (e.clientY - r.top - r.height / 2) * .2, duration: .3 });
      });
      b.addEventListener('mouseleave', function () { gsap.to(b, { x: 0, y: 0, duration: .5, ease: 'elastic.out(1,.5)' }); });
    });
  } else {
    // fallback: IntersectionObserver reveals, instant counters
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('shown'); io.unobserve(e.target); } });
    }, { threshold: .12 }) : null;
    $$('[data-reveal]').forEach(function (el) { io ? io.observe(el) : el.classList.add('shown'); });
    $$('[data-count]').forEach(countUp);
    $$('.dash').forEach(markIn);
  }

  /* ---------- testimonial carousel ---------- */
  $$('[data-carousel]').forEach(function (c) {
    var track = $('.carousel__track', c), slides = $$('.carousel__slide', c);
    var prev = $('[data-prev]', c), next = $('[data-next]', c), dotsEl = $('.dots', c);
    if (!track || !slides.length) return;
    var perView = function () { return Math.max(1, Math.round(track.clientWidth / slides[0].clientWidth)); };
    var pages = function () { return Math.max(1, slides.length - perView() + 1); };
    var idx = function () { return Math.round(track.scrollLeft / (slides[0].clientWidth + 22)); };
    function buildDots() {
      if (!dotsEl) return; dotsEl.innerHTML = '';
      for (var i = 0; i < pages(); i++) {
        (function (i) {
          var b = doc.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Go to testimonial ' + (i + 1));
          b.addEventListener('click', function () { go(i); }); dotsEl.appendChild(b);
        })(i);
      }
      sync();
    }
    function sync() { if (!dotsEl) return; var i = Math.min(idx(), pages() - 1); $$('button', dotsEl).forEach(function (b, n) { b.setAttribute('aria-current', n === i ? 'true' : 'false'); }); }
    function go(i) { var n = (i + pages()) % pages(); track.scrollTo({ left: n * (slides[0].clientWidth + 22), behavior: reduced ? 'auto' : 'smooth' }); }
    if (prev) prev.addEventListener('click', function () { go(idx() - 1); });
    if (next) next.addEventListener('click', function () { go(idx() + 1); });
    track.addEventListener('scroll', function () { window.requestAnimationFrame(sync); }, { passive: true });
    window.addEventListener('resize', buildDots);
    buildDots();
    if (!reduced) {
      var timer, start = function () { timer = setInterval(function () { go(idx() + 1); }, 6000); }, stop = function () { clearInterval(timer); };
      c.addEventListener('mouseenter', stop); c.addEventListener('mouseleave', start);
      c.addEventListener('focusin', stop); c.addEventListener('touchstart', stop, { passive: true });
      start();
    }
  });

  /* ---------- enquiry forms ---------- */
  var phoneRe = /^(\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$/;
  var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  $$('form[data-enquiry]').forEach(function (form) {
    var loadedAt = Date.now();
    var status = $('.form-status', form.parentNode) || $('.form-status', form);
    function setErr(f, on, msg) { var w = f.closest('.field'); if (!w) return; w.classList.toggle('invalid', on); if (msg) { var e = $('.err', w); if (e) e.textContent = msg; } }
    function validate() {
      var ok = true;
      $$('[required]', form).forEach(function (f) {
        var v = (f.value || '').trim(), bad = !v, msg = 'This field is required.';
        if (!bad && f.type === 'tel' && !phoneRe.test(v)) { bad = true; msg = 'Enter a valid 10-digit Indian mobile number.'; }
        if (!bad && f.type === 'email' && !emailRe.test(v)) { bad = true; msg = 'Enter a valid email address.'; }
        setErr(f, bad, msg); if (bad) ok = false;
      });
      var em = $('input[type=email]:not([required])', form);
      if (em && em.value.trim() && !emailRe.test(em.value.trim())) { setErr(em, true, 'Enter a valid email address.'); ok = false; } else if (em) setErr(em, false);
      return ok;
    }
    form.addEventListener('input', function (e) { var f = e.target; if (f && f.closest && f.closest('.field.invalid')) setErr(f, false); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      // spam protection: honeypot + minimum fill time
      var hp = $('.hp input', form);
      if ((hp && hp.value) || Date.now() - loadedAt < 2500) { return; }
      if (!validate()) { var first = $('.invalid input,.invalid select,.invalid textarea', form); if (first) first.focus(); return; }
      var data = {}; $$('input,select,textarea', form).forEach(function (f) { if (f.name && !f.closest('.hp')) data[f.name] = (f.value || '').trim(); });
      data.type = form.getAttribute('data-enquiry'); data.page = location.href;
      var lines = ['Hello Shree Digitax Solutions,', '', 'New ' + (data.type === 'product' ? 'Vouchacloud ERP' : 'service') + ' enquiry:'];
      Object.keys(data).forEach(function (k) { if (data[k] && k !== 'type' && k !== 'page') lines.push(k.replace(/_/g, ' ') + ': ' + data[k]); });
      var text = lines.join('\n');
      var btn = $('button[type=submit]', form); if (btn) { btn.disabled = true; }
      function done(msg, isErr) {
        if (btn) btn.disabled = false;
        if (status) { status.textContent = msg; status.className = 'form-status show' + (isErr ? ' error' : ''); status.setAttribute('role', 'status'); status.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }); }
        if (!isErr) { form.reset(); document.dispatchEvent(new CustomEvent('sdt:enquiry-submitted', { detail: { service: data.service || null, mode: CFG.formEndpoint ? 'api' : 'whatsapp_handoff' } })); }
      }
      if (CFG.formEndpoint) {
        fetch(CFG.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(data) })
          .then(function (r) { if (!r.ok) throw new Error('bad'); done('Thank you! Your enquiry has been sent. Our team will contact you during business hours (Mon–Sat, 9 AM–7 PM).'); })
          .catch(function () { done('Sorry, we could not send your enquiry. Please WhatsApp or email us directly using the buttons on this page.', true); });
      } else {
        // No backend configured: hand the filled enquiry to WhatsApp (nothing is pretended to be stored).
        window.open('https://wa.me/' + (CFG.whatsapp || '917030827708') + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
        done('Your enquiry is ready — press “Send” in the WhatsApp window that just opened to deliver it to our team.');
      }
    });
  });
  // contact-page tabs (general ↔ Vouchacloud)
  $$('[data-tabs]').forEach(function (t) {
    var btns = $$('[role=tab]', t), panels = btns.map(function (b) { return doc.getElementById(b.getAttribute('aria-controls')); });
    function show(i) { btns.forEach(function (b, n) { b.setAttribute('aria-selected', n === i ? 'true' : 'false'); panels[n].hidden = n !== i; }); }
    btns.forEach(function (b, i) { b.addEventListener('click', function () { show(i); }); });
    if (location.hash === '#vouchacloud') show(1);
  });
})();
