/* Shree Digitax Solutions — Revenue Sharing Program: partner application + status tracker.
   Posts to the Supabase Edge Functions (CFG.apiBase). Until apiBase is configured the form says so plainly and offers a WhatsApp hand-off — nothing is pretended to be stored. */
(function () {
  'use strict';
  var doc = document, CFG = window.SDT_CONFIG || {};
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var phoneRe = /^(\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$/, emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var api = (CFG.apiBase || '').replace(/\/$/, '');

  function setErr(field, msg) {
    var w = field.closest('.field'); if (!w) return;
    var err = $('.err', w); w.classList.toggle('invalid', !!msg);
    if (err) err.textContent = msg || '';
    field.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
  function say(el, msg, kind) { if (!el) return; el.textContent = msg; el.className = 'form-status show' + (kind === 'error' ? ' error' : ''); }

  /* ------------------------------------------------ application form */
  var form = $('#partner-form');
  if (form) {
    var status = $('#partner-status'), loadedAt = Date.now(), btn = $('button[type=submit]', form);
    form.addEventListener('input', function (e) { if (e.target.closest('.field.invalid')) setErr(e.target, ''); });

    function validate() {
      var ok = true, v;
      $$('[required]', form).forEach(function (f) {
        var msg = '';
        if (f.type === 'checkbox') { if (!f.checked) msg = 'Please accept to continue.'; }
        else {
          v = (f.value || '').trim();
          if (!v) msg = 'This field is required.';
          else if (f.name === 'mobile' && !phoneRe.test(v)) msg = 'Enter a valid 10-digit Indian mobile number.';
          else if (f.name === 'email' && !emailRe.test(v)) msg = 'Enter a valid email address.';
          else if (f.name === 'full_name' && v.length < 2) msg = 'Please enter your full name.';
        }
        setErr(f, msg); if (msg) ok = false;
      });
      return ok;
    }

    function waFallback(d) {
      var lines = ['Hello Shree Digitax Solutions, I would like to apply for the Revenue Sharing Program.', '', 'Name: ' + d.full_name, 'Mobile: ' + d.mobile, 'Email: ' + d.email, 'City: ' + d.city];
      if (d.occupation) lines.push('Occupation: ' + d.occupation);
      window.open('https://wa.me/' + (CFG.whatsapp || '917030827708') + '?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var hp = $('.hp input', form);
      if (hp && hp.value) return;                                   // honeypot
      if (!validate()) { var bad = $('.invalid input,.invalid select,.invalid textarea', form); if (bad) bad.focus(); say(status, 'Please correct the highlighted fields.', 'error'); return; }
      var d = {};
      $$('input,select,textarea', form).forEach(function (f) { if (!f.name || f.closest('.hp')) return; d[f.name] = f.type === 'checkbox' ? f.checked : (f.value || '').trim(); });
      d.elapsed_ms = Date.now() - loadedAt; d.website = '';

      if (!api) {                                                    // backend not connected yet: be honest
        say(status, 'Online applications are not switched on yet, so nothing has been saved. You can send your details to our team on WhatsApp instead.', 'error');
        waFallback(d); return;
      }
      btn.disabled = true; btn.setAttribute('aria-busy', 'true'); say(status, 'Submitting your application…');
      fetch(api + '/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), mode: 'cors', credentials: 'omit' })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, j: j }; }); })
        .then(function (res) {
          btn.disabled = false; btn.removeAttribute('aria-busy');
          if (res.s === 201 && res.j.application_code) { showSuccess(res.j.application_code, d); return; }
          if (res.s === 409) { say(status, 'An application with this mobile number or email already exists. Use "Track your application" below, or contact us on WhatsApp.', 'error'); return; }
          if (res.s === 422 && res.j.fields) { Object.keys(res.j.fields).forEach(function (k) { var f = form.elements[k]; if (f) setErr(f, String(res.j.fields[k])); }); say(status, 'Please correct the highlighted fields.', 'error'); return; }
          if (res.s === 429) { say(status, 'Too many attempts. Please wait a little while and try again.', 'error'); return; }
          say(status, 'Sorry, we could not submit your application. Please try again, or contact us on WhatsApp.', 'error');
        })
        .catch(function () { btn.disabled = false; btn.removeAttribute('aria-busy'); say(status, 'Network problem — your application was not submitted. Please check your connection and try again.', 'error'); });
    });

    function showSuccess(code, d) {
      var box = $('#partner-success'); if (!box) return;
      $('[data-app-code]', box).textContent = code;
      var track = $('#status-form'); if (track) { var c = $('[name=application_code]', track), m = $('[name=mobile]', track); if (c) c.value = code; if (m) m.value = d.mobile; }
      form.hidden = true; if (status) status.className = 'form-status'; box.hidden = false;
      var h = $('h3', box); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
      doc.dispatchEvent(new CustomEvent('sdt:registration-submitted'));
      form.reset();
    }
  }

  /* ------------------------------------------------ status tracker */
  var sform = $('#status-form');
  if (sform) {
    var out = $('#status-result');
    sform.addEventListener('submit', function (e) {
      e.preventDefault();
      var code = ($('[name=application_code]', sform).value || '').trim(), mob = ($('[name=mobile]', sform).value || '').trim();
      if (!code || !phoneRe.test(mob)) { say(out, 'Enter your application ID and the 10-digit mobile number you applied with.', 'error'); return; }
      if (!api) { say(out, 'Status tracking is not switched on yet. Please contact us on WhatsApp.', 'error'); return; }
      say(out, 'Checking…');
      fetch(api + '/application-status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ application_code: code, mobile: mob }), mode: 'cors', credentials: 'omit' })
        .then(function (r) { if (r.status === 429) throw new Error('rate'); return r.json(); })
        .then(function (j) {
          if (!j || !j.found) { say(out, 'No application found for these details. Please check the ID and mobile number.', 'error'); return; }
          var t = { pending: 'Pending Approval — our team is reviewing your application.', approved: 'Approved — please check your email for your partner login invitation.', rejected: 'Not approved this time. You are welcome to contact us for feedback.' };
          say(out, t[j.status] || 'Status: ' + j.status);
        })
        .catch(function (err) { say(out, err && err.message === 'rate' ? 'Too many checks. Please try again later.' : 'Could not check the status right now. Please try again.', 'error'); });
    });
  }
})();
