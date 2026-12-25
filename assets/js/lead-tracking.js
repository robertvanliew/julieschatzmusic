/* One GA4 event for every inquiry on the site: generate_lead.
 *
 * Every form that reaches Julie calls window.jsmLead(...) on success, so GA4
 * sees the same event name with the same parameters no matter which page or
 * tool produced the inquiry:
 *
 *   form_source  which form/tool  (e.g. "pricing-quote-tool", "first-dance-song-finder")
 *   referral     the "how did you hear about Julie" answer, when the form has one
 *   event_type   the package/event type chosen, when the form has one
 *   page_path    the page the inquiry came from (GA4 also records page_location)
 *
 * Mark generate_lead as a key event in GA4 (Admin > Events) and register
 * form_source, referral and event_type as event-scoped custom dimensions
 * (Admin > Custom definitions). Then any report can be broken down by them.
 *
 * Usage:
 *   window.jsmLead(formElement)                // reads the fields off the form
 *   window.jsmLead('pricing-quote-tool', {...}) // explicit source + extras
 * Idempotent per form element, so a double-fire cannot double-count.
 */
(function () {
  'use strict';
  function val(form, name) {
    if (!form || !form.querySelector) return '';
    var el = form.querySelector('[name="' + name + '"]');
    if (!el) return '';
    if (el.tagName === 'SELECT' && el.selectedIndex >= 0) return (el.options[el.selectedIndex].text || el.value || '').trim().slice(0, 100);
    return (el.value || '').trim().slice(0, 100);
  }
  window.jsmLead = function (source, extra) {
    var form = null, params = {};
    if (source && typeof source === 'object') {
      form = source;
      if (form.dataset && form.dataset.jsmLeadSent) return;
      if (form.dataset) form.dataset.jsmLeadSent = '1';
      params.form_source = val(form, 'form_source') || form.id || 'form';
      params.referral = val(form, 'referral') || val(form, 'heard_from') || '';
      params.event_type = val(form, 'event_type') || val(form, 'service') || val(form, 'package') || '';
    } else {
      params.form_source = String(source || 'form');
    }
    if (extra) Object.keys(extra).forEach(function (k) { if (extra[k] != null && extra[k] !== '') params[k] = String(extra[k]).slice(0, 100); });
    params.page_path = window.location.pathname;
    try { var at = JSON.parse(sessionStorage.getItem('jsm_attribution') || 'null'); if (at && at.ai) params.ai_referral = at.ai; } catch (e) {}
    if (!params.referral) delete params.referral;
    if (!params.event_type) delete params.event_type;
    if (typeof gtag === 'function') gtag('event', 'generate_lead', params);
  };

  // ── Attribution: where this visitor came from ──────────────────────────
  // Remembered for the browser session on the first page they land on, then
  // attached to any form they submit (hidden fields ai_referral, landing_page,
  // first_referrer, page_url) so Julie's inquiry email says "Found you
  // through ChatGPT". ChatGPT also tags its links with utm_source=chatgpt.com.
  var AI_SOURCES = [
    [/(^|\.)chatgpt\.com$|(^|\.)chat\.openai\.com$|^chatgpt\.com$/, 'ChatGPT'],
    [/(^|\.)perplexity\.ai$/, 'Perplexity'],
    [/(^|\.)claude\.ai$/, 'Claude'],
    [/^gemini\.google\.com$|^bard\.google\.com$/, 'Gemini'],
    [/(^|\.)copilot\.microsoft\.com$|^copilot\.cloud\.microsoft$/, 'Copilot'],
    [/(^|\.)meta\.ai$/, 'Meta AI'],
    [/(^|\.)grok\.com$/, 'Grok'],
    [/(^|\.)deepseek\.com$/, 'DeepSeek']
  ];
  function aiFrom(host) {
    for (var i = 0; i < AI_SOURCES.length; i++) if (AI_SOURCES[i][0].test(host)) return AI_SOURCES[i][1];
    return '';
  }
  var ATTR_KEY = 'jsm_attribution';
  function readAttr() { try { return JSON.parse(sessionStorage.getItem(ATTR_KEY) || 'null'); } catch (e) { return null; } }
  (function captureAttr() {
    if (readAttr()) return;
    var ref = '', refHost = '';
    try { if (document.referrer) { var u = new URL(document.referrer); refHost = u.hostname; ref = /(^|\.)julieschatzmusic\.com$/.test(refHost) ? '' : u.origin + u.pathname; } } catch (e) {}
    var utm = '';
    try { utm = (new URLSearchParams(location.search).get('utm_source') || '').toLowerCase(); } catch (e) {}
    var ai = aiFrom(refHost) || aiFrom(utm.replace(/^https?:\/\//, '').split('/')[0]);
    var attr = { ai: ai, landing: location.pathname, referrer: ref };
    try { sessionStorage.setItem(ATTR_KEY, JSON.stringify(attr)); } catch (e) {}
  })();
  // Public so the JSON-posting widgets (song finder picks) can send it too.
  window.jsmAttribution = function () {
    var a = readAttr() || {};
    var out = { page_url: location.origin + location.pathname };
    if (a.ai) out.ai_referral = a.ai;
    if (a.landing) out.landing_page = a.landing;
    if (a.referrer) out.first_referrer = a.referrer;
    return out;
  };
  // Capture phase: runs before each form's own submit handler builds its FormData.
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || !form.action || !/\/api\/inquiry\/?$/.test(form.getAttribute('action') || '')) return;
    var attr = window.jsmAttribution();
    Object.keys(attr).forEach(function (k) {
      var el = form.querySelector('input[type="hidden"][name="' + k + '"]');
      if (!el) { el = document.createElement('input'); el.type = 'hidden'; el.name = k; form.appendChild(el); }
      el.value = attr[k];
    });
  }, true);

  // Event dates cannot be in the past: the picker greys them out and the browser
  // refuses to submit one. (The server checks again, see api/inquiry.js.)
  function limitDates() {
    var d = new Date();
    var today = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    var inputs = document.querySelectorAll('input[type="date"][name="event_date"], input[type="date"][name="date"]');
    for (var i = 0; i < inputs.length; i++) if (!inputs[i].min) inputs[i].min = today;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', limitDates);
  else limitDates();

  // The calendar behind every event date field (assets/js/night-calendar.js):
  // type a date in words, slide along the years, see that evening's sunset, and
  // nights Julie already has are crossed out. Loads once a date field is near use;
  // if it cannot load, the browser's own date picker still works.
  var DATES = 'input[type="date"][name="event_date"], input[type="date"][name="date"]', calendar;
  function loadCalendar() {
    if (calendar) return calendar;
    var booked = fetch('/assets/data/booked-dates.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
    var engine = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = '/assets/js/night-calendar.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    calendar = Promise.all([booked, engine]).then(function (r) {
      var nights = r[0].dates || [];
      return {
        theme: { bg: '#160f24', ink: '#F4EFE6', soft: 'rgba(244,239,230,0.76)', line: 'rgba(244,239,230,0.22)', mark: '#d4b872', fill: '#d4b872', on: '#160f24', r: '6px', font: "'Inter', system-ui, sans-serif" },
        status: function (d) { return nights.indexOf(d) === -1 ? null : { kind: 'booked', text: 'Julie already has a booking. Ask anyway: both may be possible' }; }
      };
    });
    return calendar;
  }
  function useCalendar() {
    if (!document.querySelector(DATES)) return;
    loadCalendar().then(function (options) {
      document.querySelectorAll(DATES).forEach(function (el) { window.NightCalendar.enhance(el, options); });
    }).catch(function () {});
  }
  window.addEventListener('load', function () { (window.requestIdleCallback || setTimeout)(useCalendar); });
  document.addEventListener('click', function () { setTimeout(useCalendar, 60); }, true); // forms that open in a pop-up

  // Pages that report leads to Meta through fbTrack('Lead', ...) get the GA4
  // event automatically, with content_name as the source.
  var tries = 0;
  (function wrapFbTrack() {
    if (typeof window.fbTrack === 'function' && !window.fbTrack.__jsmWrapped) {
      var orig = window.fbTrack;
      var wrapped = function (eventName, customData, userData) {
        if (eventName === 'Lead') window.jsmLead((customData && (customData.form_source || customData.content_name)) || 'lead');
        return orig.apply(this, arguments);
      };
      wrapped.__jsmWrapped = true;
      window.fbTrack = wrapped;
    } else if (tries++ < 20 && typeof window.fbTrack !== 'function') {
      setTimeout(wrapFbTrack, 250);
    }
  })();
})();
