/**
 * Inquiry pop-up: every "inquire" call to action opens the inquiry form on the
 * page the visitor is on, instead of sending them to the homepage form.
 *
 * Catches clicks on links to /#inquire (and /#inquiry) and /bookings/ (with or
 * without ?package=...&note=...), anywhere on the page, including the floating
 * "Inquire" pill. The homepage and /bookings/ keep their own inline forms, so
 * on those two pages nothing is intercepted. With scripting off, or if this
 * file fails to load, the links still work and go to the homepage form.
 *
 * The form posts to /api/inquiry/ exactly like the homepage form: same fields,
 * same checks (honeypot, time trap, email, phone, date).
 * lead-tracking.js adds page_url / attribution fields on submit and
 * window.jsmLead() records generate_lead, so pop-up leads are counted and
 * Julie's email says which page they came from (form_source "inquiry-modal").
 * Loaded by global-inquire-cta.js on every page.
 */
(function () {
  'use strict';
  if (window.__jsmInquiryModal) return;
  window.__jsmInquiryModal = true;

  // The homepage and /bookings/ have their own inline form, so their inquiry
  // links keep scrolling to it; only Julie's email links open the pop-up there.
  var path = location.pathname.replace(/index\.html$/, '');
  var hasInlineForm = path === '/' || /^\/bookings(\/|\.html)?$/.test(path);
  var BOOKINGS_EMAIL = 'bookings@julieschatzmusic.com';

  var DISPOSABLE = ['mailinator.com', 'tempmail.com', 'temp-mail.io', 'temp-mail.org', 'guerrillamail.com', 'guerrillamail.net',
    'sharklasers.com', 'yopmail.com', '10minutemail.com', 'throwawaymail.com', 'dispostable.com', 'trashmail.com', 'maildrop.cc',
    'getairmail.com', 'mailnesia.com', 'mytemp.email', 'fakeinbox.com', 'spam4.me', 'mohmal.com', 'tempr.email', 'emailondeck.com',
    'tempemail.com', 'mailcatch.com', 'dropmail.me', 'tempmail.plus', 'mail.tm', 'mailsac.com', 'tmpmail.org', 'tempmailo.com'];

  // /bookings/?package=... values mapped onto the form's event types.
  var PACKAGE_TO_EVENT = {
    'private-1hr': 'private-1hr', 'proposal': 'proposal', 'corporate': 'corporate',
    'undecided': 'other', 'dj-dx-julie': 'dj-dx-julie', 'duo-extended': 'dj-dx-julie', 'duo-luxury': 'dj-dx-julie',
  };

  function timeOptions() {
    var o = '<option value="" selected>Not sure yet</option>';
    for (var m = 9 * 60; m <= 23 * 60; m += 30) {
      var h = Math.floor(m / 60), mm = ('0' + (m % 60)).slice(-2);
      o += '<option value="' + ('0' + h).slice(-2) + ':' + mm + '">' + ((h % 12) || 12) + ':' + mm + (h >= 12 ? ' PM' : ' AM') + '</option>';
    }
    return o;
  }

  var css = [
    '.jim{border:0;padding:0;margin:auto;width:min(640px,calc(100vw - 32px));max-height:calc(100dvh - 32px);',
    'background:#140d22;color:#F4EFE6;border-radius:14px;box-shadow:0 30px 80px rgba(0,0,0,0.6);overflow:auto;',
    'outline:1px solid rgba(244,239,230,0.14);}',
    '.jim::backdrop{background:rgba(8,5,14,0.72);}',
    '.jim__inner{padding:36px 32px 28px;position:relative;}',
    '.jim__close{position:absolute;top:14px;right:14px;width:40px;height:40px;border-radius:50%;border:1px solid rgba(244,239,230,0.3);',
    'background:transparent;color:#F4EFE6;font-size:20px;line-height:1;cursor:pointer;}',
    '.jim__close:hover{border-color:rgba(244,239,230,0.7);}',
    '.jim__close:focus-visible,.jim button:focus-visible,.jim input:focus-visible,.jim select:focus-visible,.jim textarea:focus-visible{outline:2px solid #d4b872;outline-offset:2px;}',
    '.jim h2{font-family:"Playfair Display",Georgia,serif;font-style:italic;font-weight:400;font-size:clamp(26px,4vw,32px);line-height:1.15;margin:0 48px 6px 0;color:#fff;}',
    '.jim__lede{font-family:"Cormorant Garamond",Georgia,serif;font-size:18px;line-height:1.45;color:rgba(244,239,230,0.85);margin:0 0 22px;}',
    '.jim__row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 14px;}',
    '@media(max-width:560px){.jim__row{grid-template-columns:minmax(0,1fr);}.jim__inner{padding:28px 18px 22px;}}',
    '.jim__field{display:flex;flex-direction:column;gap:7px;margin-bottom:14px;min-width:0;}',
    '.jim__label{font-family:"Inter",system-ui,sans-serif;font-size:11px;font-weight:500;letter-spacing:0.16em;text-transform:uppercase;color:rgba(244,239,230,0.95);}',
    '.jim input,.jim select,.jim textarea{width:100%;box-sizing:border-box;background:rgba(255,255,255,0.06);border:1px solid rgba(244,239,230,0.4);',
    'border-radius:10px;padding:12px 14px;color:#fff;font:15px/1.4 "Inter",system-ui,sans-serif;color-scheme:dark;-webkit-appearance:none;appearance:none;}',
    '.jim select{cursor:pointer;background-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'10\' height=\'6\' viewBox=\'0 0 10 6\'%3E%3Cpath d=\'M1 1l4 4 4-4\' stroke=\'rgba(255,255,255,0.85)\' stroke-width=\'1.5\' fill=\'none\' stroke-linecap=\'round\'/%3E%3C/svg%3E");',
    'background-repeat:no-repeat;background-position:right 14px center;padding-right:36px;}',
    '.jim select option,.jim select optgroup{background:#0F0A1A;color:#fff;}',
    '.jim input::placeholder,.jim textarea::placeholder{color:rgba(255,255,255,0.5);}',
    '.jim input:focus,.jim select:focus,.jim textarea:focus{border-color:rgba(168,85,247,0.8);background:rgba(168,85,247,0.08);}',
    '.jim textarea{resize:vertical;min-height:110px;}',
    '.jim__song{margin:0 0 20px;padding-left:14px;border-left:2px solid #d4b872;font:500 15px/1.5 "Inter",system-ui,sans-serif;color:#fff;}.jim__song[hidden]{display:none;}',
    '.jim__more{margin:0 0 18px;border-top:1px solid rgba(244,239,230,0.18);border-bottom:1px solid rgba(244,239,230,0.18);}',
    '.jim__more summary{display:flex;align-items:center;justify-content:space-between;min-height:52px;font:500 15px "Inter",system-ui,sans-serif;color:#fff;cursor:pointer;list-style:none;}',
    '.jim__more summary::-webkit-details-marker{display:none;}',
    '.jim__more summary::after{content:"";flex:none;width:8px;height:8px;margin:0 6px 4px 12px;border:solid #d4b872;border-width:0 1.5px 1.5px 0;transform:rotate(45deg);}',
    '.jim__more[open] summary::after{margin-bottom:-4px;transform:rotate(225deg);}',
    '.jim__more summary:focus-visible{outline:2px solid #d4b872;outline-offset:2px;}',
    '.jim__more-in{padding:10px 0 4px;}',
    '.jim__consent{display:flex;gap:10px;align-items:flex-start;margin:6px 0 18px;font-family:"Inter",system-ui,sans-serif;font-size:13px;color:rgba(244,239,230,0.8);}',
    '.jim__consent input{width:18px;height:18px;flex:0 0 18px;margin-top:2px;padding:0;border-radius:4px;-webkit-appearance:auto;appearance:auto;accent-color:#9333ea;}',
    '.jim__consent a{color:#d4b872;}',
    '.jim__submit{width:100%;min-height:52px;border:0;border-radius:10px;cursor:pointer;background:linear-gradient(90deg,#7B2CBF,#9333ea);color:#F4EFE6;',
    'font:600 13px "Inter",system-ui,sans-serif;letter-spacing:0.16em;text-transform:uppercase;}',
    '.jim__submit:hover{filter:brightness(1.1);}',
    '.jim__submit[disabled]{opacity:0.7;cursor:wait;}',
    '.jim__note{font-family:"Inter",system-ui,sans-serif;font-size:12px;color:rgba(244,239,230,0.6);text-align:center;margin:12px 0 0;}',
    '.jim__error{font-family:"Inter",system-ui,sans-serif;font-size:14px;color:#ffb4b4;margin:12px 0 0;}',
    '.jim__done{text-align:center;padding:24px 0 8px;}',
    '.jim__done p{font-family:"Cormorant Garamond",Georgia,serif;font-size:18px;color:rgba(244,239,230,0.85);}',
    '.jim__gotcha{position:absolute;left:-10000px;width:1px;height:1px;opacity:0;}',
    'body.jim-open{overflow:hidden;}',
  ].join('');

  var html =
    '<div class="jim__inner">' +
    '<button type="button" class="jim__close" aria-label="Close">&times;</button>' +
    '<div class="jim__body">' +
    '<h2 id="jimTitle">Tell Julie about your event</h2>' +
    '<p class="jim__lede">A few details and Julie replies within 24 hours with availability and a quote.</p>' +
    '<p class="jim__song" hidden></p>' +
    '<form class="jim__form" action="/api/inquiry/" method="POST" novalidate>' +
    '<input type="text" name="_gotcha" class="jim__gotcha" tabindex="-1" autocomplete="off" aria-hidden="true">' +
    '<input type="hidden" name="_subject" value="New Booking Inquiry · pop-up form">' +
    '<input type="hidden" name="_loaded_at" value="">' +
    '<input type="hidden" name="form_source" value="inquiry-modal">' +
    '<input type="hidden" name="service" value="">' +
    '<div class="jim__row">' +
    '<label class="jim__field"><span class="jim__label">Your name</span><input type="text" name="name" autocomplete="name" placeholder="Full name" required minlength="2"></label>' +
    '<label class="jim__field"><span class="jim__label">Email</span><input type="email" name="email" autocomplete="email" placeholder="you@email.com" required></label>' +
    '</div>' +
    '<div class="jim__row">' +
    '<label class="jim__field"><span class="jim__label">Event date</span><input type="date" name="event_date" required></label>' +
    '<label class="jim__field"><span class="jim__label">Event type</span><select name="event_type" required>' +
    '<option value="" disabled selected>Select…</option>' +
    '<optgroup label="Wedding"><option value="wedding-ceremony">Wedding Ceremony</option><option value="wedding-cocktail">Cocktail Hour Only</option>' +
    '<option value="wedding-ceremony-cocktail">Ceremony + Cocktail Hour</option><option value="wedding-full-day">Full Day Soloist (through dinner)</option>' +
    '<option value="duo-ceremony">Violin and Piano Duo · Ceremony</option><option value="duo-ceremony-cocktail">Violin and Piano Duo · Ceremony + Cocktail</option></optgroup>' +
    '<optgroup label="Private and corporate"><option value="private-1hr">Private Event (1 hour)</option><option value="proposal">Proposal</option>' +
    '<option value="corporate">Corporate Gala / Brand Event</option><option value="dj-dx-julie">DJ DX × Julie (DJ + Live Violin)</option></optgroup>' +
    '<optgroup label="Other"><option value="production">Production &amp; Studio Work</option><option value="other">Other / Not Sure Yet</option></optgroup>' +
    '</select></label>' +
    '</div>' +
    '<label class="jim__consent"><input type="checkbox" name="consent" required><span>I agree to be contacted about this inquiry. <a href="/privacy/" target="_blank" rel="noopener">Privacy policy</a>.</span></label>' +
    '<details class="jim__more"><summary>Add more details (optional)</summary><div class="jim__more-in">' +
    '<div class="jim__row">' +
    '<label class="jim__field"><span class="jim__label">Phone</span><input type="tel" name="phone" autocomplete="tel" inputmode="tel" maxlength="25" placeholder="+1 555 123 4567"></label>' +
    '<label class="jim__field"><span class="jim__label">Venue or town</span><input type="text" name="venue" placeholder="Venue name, or just the town for now"></label>' +
    '</div>' +
    '<div class="jim__row">' +
    '<label class="jim__field"><span class="jim__label">Start time (approximate)</span><select name="start_time">' + timeOptions() + '</select></label>' +
    '<label class="jim__field"><span class="jim__label">How long do you need music?</span><select name="event_hours">' +
    '<option value="not-sure" selected>Not sure yet</option><option value="30-min">30 minutes (ceremony only)</option><option value="1-hr">1 hour</option>' +
    '<option value="1.5-hr">1.5 hours</option><option value="2-hr">2 hours</option><option value="3-hr">3 hours</option><option value="4-hr">4 hours</option><option value="5-plus-hr">5+ hours</option></select></label>' +
    '</div>' +
    '<div class="jim__row">' +
    '<label class="jim__field"><span class="jim__label">Guest count</span><select name="guest_count">' +
    '<option value="" selected>Not sure yet</option><option value="under-50">Under 50</option><option value="50-100">50–100</option>' +
    '<option value="100-150">100–150</option><option value="150-250">150–250</option><option value="250-plus">250+</option></select></label>' +
    '<label class="jim__field"><span class="jim__label">How did you hear about Julie?</span><input type="text" name="referral" placeholder="Instagram, planner, friend…"></label>' +
    '</div>' +
    '<label class="jim__field"><span class="jim__label">Tell Julie about your event</span>' +
    '<textarea name="message" rows="4" placeholder="Ceremony, cocktail hour or reception? Songs you love, the feel you want for the day…"></textarea></label>' +
    '</div></details>' +
    '<button type="submit" class="jim__submit">Send inquiry</button>' +
    '<p class="jim__error" data-error hidden></p>' +
    '<p class="jim__note">Typically responds within 24 hours. All inquiries confidential.</p>' +
    '</form></div></div>';

  var dialog, form, openedAt = 0, lastTrigger = null;

  function build() {
    if (dialog) return;
    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    dialog = document.createElement('dialog');
    dialog.className = 'jim';
    dialog.setAttribute('aria-labelledby', 'jimTitle');
    dialog.innerHTML = html;
    document.body.appendChild(dialog);
    form = dialog.querySelector('form');

    var d = new Date();
    var pad = function (n) { return ('0' + n).slice(-2); };
    var date = form.querySelector('[name="event_date"]');
    date.min = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    date.max = (d.getFullYear() + 3) + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

    dialog.querySelector('.jim__close').addEventListener('click', close);
    dialog.addEventListener('click', function (e) { if (e.target === dialog) close(); });
    dialog.addEventListener('close', function () {
      document.body.classList.remove('jim-open');
      if (lastTrigger && lastTrigger.focus) lastTrigger.focus();
    });
    form.addEventListener('submit', onSubmit);
  }

  function open(params, trigger) {
    build();
    lastTrigger = trigger || null;
    openedAt = Date.now();
    form.querySelector('[name="_loaded_at"]').value = String(openedAt);
    if (params) {
      var pkg = params.get('package') || '', note = params.get('note') || '';
      if (pkg) {
        form.querySelector('[name="service"]').value = pkg;
        var ev = PACKAGE_TO_EVENT[pkg];
        if (ev) form.querySelector('[name="event_type"]').value = ev;
      }
      var msg = form.querySelector('[name="message"]');
      if (note && !msg.value.trim()) { msg.value = note + ': '; }
      // Song finder "Ask for it live" links: /#inquire?song=Moon%20River
      var song = (params.get('song') || '').trim();
      if (song && msg.value.indexOf(song) === -1) {
        msg.value = ('Song request: ' + song + '. ' + msg.value).trim() + ' ';
      }
      // The message is folded away, so say which song is in it.
      var said = dialog.querySelector('.jim__song');
      said.hidden = !song;
      said.textContent = song ? 'Your song: ' + song + '. It is already in your message.' : '';
    }
    document.body.classList.add('jim-open');
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    var first = form.querySelector('[name="name"]');
    if (first) first.focus();
    if (typeof gtag === 'function') gtag('event', 'inquiry_modal_open', { page_path: location.pathname });
  }

  function close() {
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else { dialog.removeAttribute('open'); document.body.classList.remove('jim-open'); }
  }

  // Opens "Add more details" when the field is inside it.
  function showMore(field) {
    var more = field.closest('details');
    if (more) more.open = true;
  }

  function showError(msg, field) {
    var el = form.querySelector('[data-error]');
    el.textContent = msg;
    el.hidden = false;
    if (field) showMore(field);
    if (field && field.focus) field.focus();
  }

  function onSubmit(e) {
    e.preventDefault();
    var err = form.querySelector('[data-error]');
    err.hidden = true;
    if (form.querySelector('[name="_gotcha"]').value) return;      // honeypot: drop silently
    if (Date.now() - openedAt < 4000) return;                       // time trap: drop silently

    var required = form.querySelectorAll('[required]');
    for (var i = 0; i < required.length; i++) {
      var f = required[i];
      if (f.type === 'checkbox' ? !f.checked : !(f.value || '').trim()) {
        var label = f.type === 'checkbox' ? 'consent to be contacted'
          : ((f.closest('.jim__field') || {}).querySelector ? f.closest('.jim__field').querySelector('.jim__label').textContent : 'a required field');
        return showError('Please fill in: ' + label + '.', f);
      }
    }
    var email = form.querySelector('[name="email"]');
    var ev = email.value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(ev)) return showError('That email address looks invalid. Please double-check.', email);
    if (DISPOSABLE.indexOf(ev.slice(ev.lastIndexOf('@') + 1)) >= 0) return showError('Please use a permanent email address. Julie replies by email.', email);

    var phone = form.querySelector('[name="phone"]');
    var digits = phone.value.replace(/\D/g, '');
    if (phone.value.trim() && digits.length < 10) return showError('Please include a phone number with area code (10+ digits), or leave it blank.', phone);
    if (digits.length > 15 || /(\d)\1{6,}/.test(digits) || /1234567|2345678|3456789|4567890/.test(digits)) return showError('Please enter a valid phone number.', phone);

    var date = form.querySelector('[name="event_date"]');
    var picked = new Date(date.value + 'T00:00:00'), today = new Date();
    today.setHours(0, 0, 0, 0);
    if (isNaN(picked.getTime())) return showError('Please select a valid event date.', date);
    if (picked < today) return showError('Please pick a date that has not passed yet.', date);

    var btn = form.querySelector('.jim__submit');
    btn.disabled = true;
    btn.textContent = 'Sending…';
    fetch(form.getAttribute('action'), {
      method: 'POST',
      body: new URLSearchParams(new FormData(form)),
      headers: { 'Accept': 'application/json' },
    }).then(function (resp) {
      if (resp.ok) return success();
      return resp.json().catch(function () { return null; }).then(function (j) {
        var detail = j && j.errors && j.errors.length ? ' (' + j.errors.map(function (x) { return x.message; }).join('; ') + ')' : '';
        throw new Error('Something went wrong' + detail + '. Please try again in a moment.');
      });
    }).catch(function (x) {
      btn.disabled = false;
      btn.textContent = 'Send inquiry';
      showError(x && x.message && x.message.indexOf('Something') === 0 ? x.message : 'Could not reach the server. Please check your connection and try again.');
    });
  }

  function success() {
    if (window.jsmLead) window.jsmLead(form);
    var body = dialog.querySelector('.jim__body');
    body.innerHTML = '<div class="jim__done"><h2 id="jimTitle">Thank you.</h2><p>Your inquiry is in. Julie will be in touch within 24 hours.</p></div>';
  }

  // "#inquire" or "#inquiry", optionally with its own query after the hash
  // ("#inquire?song=Moon%20River"), merged with any query before it.
  // Returns null for any other hash.
  function inquiryHash(hash, search) {
    var m = /^#inquir(?:e|y)(?:\?(.*))?$/.exec(hash || '');
    if (!m) return null;
    var out = new URLSearchParams(search || '');
    new URLSearchParams(m[1] || '').forEach(function (v, k) { out.set(k, v); });
    return out;
  }

  // Which links open the pop-up.
  function inquiryParams(a) {
    var href = a.getAttribute('href');
    if (!href || a.target === '_blank' || a.hasAttribute('download')) return null;
    // Julie's email address: the form instead of the visitor's mail app.
    // A mailto subject (e.g. "Corporate Inquiry") becomes the note.
    var mail = /^mailto:([^?]*)(\?(.*))?$/i.exec(href);
    if (mail) {
      if (decodeURIComponent(mail[1]).trim().toLowerCase() !== BOOKINGS_EMAIL) return null;
      var q = new URLSearchParams(mail[3] || '');
      var out = new URLSearchParams();
      var subject = (q.get('subject') || '').trim();
      if (/corporate/i.test(subject)) out.set('package', 'corporate');
      if (subject) out.set('note', subject);
      return out;
    }
    if (hasInlineForm) return null;
    var u;
    try { u = new URL(href, location.href); } catch (e) { return null; }
    if (!/(^|\.)julieschatzmusic\.com$/.test(u.hostname) && u.origin !== location.origin) return null;
    var p = u.pathname.replace(/index\.html$/, '');
    if (p === '/') return inquiryHash(u.hash, u.search);
    if (/^\/bookings(\/|\.html)?$/.test(p) && !u.hash) return u.searchParams;
    return null;
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var params = inquiryParams(a);
    if (!params) return;
    e.preventDefault();
    open(params, a);
  });

  // A visitor who arrives on a page with #inquire in the address bar gets the form too.
  var arrival = hasInlineForm ? null : inquiryHash(location.hash, location.search);
  if (arrival) {
    var openFromHash = function () { open(arrival, null); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', openFromHash); else openFromHash();
  }
})();
