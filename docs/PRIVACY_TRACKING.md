# Analytics & privacy configuration

- Tracker: `site/assets/js/track.js`. It does nothing until `SDT_CONFIG.apiBase` is set and the visitor clicks **Accept analytics**. Do-Not-Track / Global Privacy Control = treated as declined (no banner).
- Stored in the browser: `sdt_consent`, a random visitor id (localStorage), a random session id (sessionStorage). No cookies.
- Sent: event name, path, device class (mobile/tablet/desktop), referrer host and UTM tags (first page of the session), service slug, seconds engaged. Never: IP address, user-agent, form values, names, phone numbers.
- Server: `track` function whitelists fields, requires `consent:true`, rate-limits by a salted hash of the IP (raw IP not stored).
- Retention: setting `analytics_retention_days` (default 395) – a nightly job removes older raw events; daily summaries remain.
- Turn off entirely: `trackingEnabled: false` in `config.js`, or leave `apiBase` empty.
- Legal pages are **drafts** until reviewed (see DEPLOYMENT §3.4).
