/*
 * Form guard: Cloudflare Turnstile on every form that sends email.
 * Server half: lib/form-guard.js. Loaded on every page by global-inquire-cta.js.
 *
 * Off while SITE_KEY is empty. Once set, the first time a visitor touches a guarded
 * form, Turnstile loads and runs invisibly (it only shows a box in the rare case it
 * needs the visitor to click). Its token rides along in the form as
 * cf-turnstile-response, plus _ts_state ('ok', 'pending' or 'error') so the server
 * can tell "the check couldn't load on this phone" (lead still delivered) from
 * "nobody loaded this page" (a bot posting directly).
 *
 * Guarded forms: action="/api/inquiry/" or "/api/picks/", or any form with data-guard.
 * Forms that post JSON read the fields with window.jsmGuard.fields(form), or
 * window.jsmGuard.fresh(form) for a second send from the same form (tokens are single use).
 */
(function () {
  'use strict';
  if (window.jsmGuard) return;

  // Cloudflare Turnstile site key (public, safe to publish). Empty = guard off.
  var SITE_KEY = '0x4AAAAAAG-mbT248F0gl-yL';

  var API = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  var TARGET = /\/api\/(inquiry|picks)\/?$/;
  var loading = null;
  var forms = [];

  function guarded(form) {
    if (!form || form.tagName !== 'FORM') return false;
    if (form.hasAttribute('data-guard')) return true;
    return TARGET.test((form.getAttribute('action') || '').split('?')[0]);
  }

  function rec(form) {
    for (var i = 0; i < forms.length; i++) if (forms[i].form === form) return forms[i];
    return null;
  }

  function setState(r, state) {
    r.state = state;
    var input = r.form.querySelector('input[name="_ts_state"]');
    if (!input) {
      input = document.createElement('input');
      input.type = 'hidden';
      input.name = '_ts_state';
      r.form.appendChild(input);
    }
    input.value = state;
    if (state !== 'pending') { var w = r.waiters; r.waiters = []; w.forEach(function (fn) { fn(); }); }
  }

  function load() {
    if (loading) return loading;
    loading = new Promise(function (resolve) {
      var done = false;
      function finish(ok) { if (!done) { done = true; resolve(ok); } }
      var s = document.createElement('script');
      s.src = API;
      s.async = true;
      s.onload = function () { finish(!!window.turnstile); };
      s.onerror = function () { finish(false); };
      document.head.appendChild(s);
      setTimeout(function () { finish(!!window.turnstile); }, 8000);
    });
    return loading;
  }

  function attach(form) {
    if (!SITE_KEY || !guarded(form) || rec(form)) return;
    var r = { form: form, id: null, token: '', used: false, state: 'pending', waiters: [] };
    forms.push(r);
    setState(r, 'pending');
    load().then(function (ok) {
      if (!ok) return setState(r, 'error');
      var box = document.createElement('div');
      box.className = 'jsm-guard';
      box.style.gridColumn = '1 / -1';
      form.appendChild(box);
      try {
        r.id = window.turnstile.render(box, {
          sitekey: SITE_KEY,
          appearance: 'interaction-only',
          'response-field-name': 'cf-turnstile-response',
          'refresh-expired': 'auto',
          callback: function (token) { r.token = token; r.used = false; setState(r, 'ok'); },
          'expired-callback': function () { r.token = ''; setState(r, 'pending'); },
          'error-callback': function () { r.token = ''; setState(r, 'error'); return true; },
        });
      } catch (e) { setState(r, 'error'); }
    });
  }

  // Load on first touch, not on page load: most visitors never open a form.
  function onTouch(e) {
    var form = e.target && e.target.closest ? e.target.closest('form') : null;
    if (form) attach(form);
  }
  document.addEventListener('focusin', onTouch, true);
  document.addEventListener('pointerdown', onTouch, true);

  // The visitor may already be typing by the time this script arrives.
  if (document.activeElement) onTouch({ target: document.activeElement });

  // A token works once. After a send, get a new one so a retry still passes.
  document.addEventListener('submit', function (e) {
    attach(e.target); // sent before any touch was seen (Enter key, autofill): marks it 'pending', not a bot
    var r = rec(e.target);
    if (!r) return;
    r.used = true;
    setTimeout(function () {
      if (r.id != null && window.turnstile && r.used) { r.token = ''; setState(r, 'pending'); window.turnstile.reset(r.id); }
    }, 3000);
  }, true);

  function fields(form) {
    var r = rec(form);
    if (!r) return SITE_KEY ? { _ts_state: 'error' } : {};
    return r.token ? { 'cf-turnstile-response': r.token, _ts_state: r.state } : { _ts_state: r.state };
  }

  // Fields with a token nobody has sent yet. Waits up to 6 seconds for a new one.
  function fresh(form) {
    var r = rec(form);
    if (!r || !window.turnstile || r.id == null) return Promise.resolve(fields(form));
    if (r.token && !r.used) { r.used = true; return Promise.resolve(fields(form)); }
    return new Promise(function (resolve) {
      var t = setTimeout(function () { resolve(fields(form)); }, 6000);
      r.waiters.push(function () { clearTimeout(t); r.used = true; resolve(fields(form)); });
      r.token = '';
      setState(r, 'pending');
      window.turnstile.reset(r.id);
    });
  }

  window.jsmGuard = { fields: fields, fresh: fresh, attach: attach };
})();
