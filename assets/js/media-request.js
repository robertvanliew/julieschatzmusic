/* "Ask to use this video / photo": a pop-up request form, on the page the visitor
   is already on. Loaded on every page by global-inquire-cta.js. It opens from the
   clip player, the photo viewer, the homepage highlight player and the copyright
   notice; without JavaScript those links still lead to /photo-licensing/.
   Sends to /api/inquiry/ (form_source "media-request") behind the same human check
   as every other form. Open it from code with window.jsmMediaRequest(info). */
(function () {
  'use strict';
  if (window.jsmMediaRequest || !window.HTMLDialogElement) return;
  var USES = ['Social media', 'Website or blog', 'Press or article', 'Venue or vendor marketing', 'Personal keepsake', 'Something else'];
  var dialog, form, status, info = {}, opener;

  function make() {
    var css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = '/assets/css/media-request.css';
    document.head.appendChild(css);
    dialog = document.createElement('dialog');
    dialog.className = 'ask';
    dialog.setAttribute('aria-labelledby', 'askTitle');
    dialog.innerHTML =
      '<button type="button" class="ask__close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 5 5 6.4l5.6 5.6L5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6z"/></svg></button>' +
      '<div class="ask__media"><img alt=""><div><h2 id="askTitle"></h2><p class="ask__name"></p><p class="ask__where"></p></div></div>' +
      '<form class="ask__form" action="/api/inquiry/" method="POST" novalidate>' +
      '<input type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true" class="ask__trap">' +
      '<input type="hidden" name="form_source" value="media-request"><input type="hidden" name="_loaded_at"><input type="hidden" name="page_url">' +
      '<input type="hidden" name="media_title"><input type="hidden" name="media_link"><input type="hidden" name="media_by">' +
      '<fieldset><legend>Where would you like to use it?</legend><div class="ask__uses">' + USES.map(function (u, i) {
        return '<label><input type="radio" name="media_use" value="' + u + '"' + (i ? '' : ' required') + '><span>' + u + '</span></label>';
      }).join('') + '</div></fieldset>' +
      '<div class="ask__pair"><label>Your name<input type="text" name="name" autocomplete="name" required maxlength="70"></label>' +
      '<label>Email<input type="email" name="email" autocomplete="email" required></label></div>' +
      '<label>Anything Julie should know <span>(optional)</span><textarea name="message" rows="3" maxlength="2000" placeholder="For example, which account or publication, and for how long"></textarea></label>' +
      '<p class="ask__error" role="alert"></p><button type="submit" class="ask__send">Send request</button><p class="ask__note"></p></form>' +
      '<div class="ask__done" hidden tabindex="-1"><h2>Your request is on its way.</h2><p>Julie will reply by email within 24 hours. Please wait for her yes before using it.</p><button type="button" class="ask__send">Keep watching</button></div>';
    document.body.appendChild(dialog);
    form = dialog.querySelector('form');
    dialog.querySelector('.ask__close').addEventListener('click', close);
    dialog.querySelector('.ask__done button').addEventListener('click', close);
    dialog.addEventListener('click', function (e) { if (e.target === dialog) close(); });
    dialog.addEventListener('close', function () { if (info.done) info.done(); if (opener && opener.isConnected) opener.focus({ preventScroll: true }); });
    // Keys typed here must not reach the player or viewer behind it.
    dialog.addEventListener('keydown', function (e) { e.stopPropagation(); });
    dialog.addEventListener('cancel', function (e) { e.stopPropagation(); });
    form.addEventListener('submit', send);
  }
  function close() { dialog.close(); }
  function error(text, field) {
    form.querySelector('.ask__error').textContent = text || '';
    if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
  }
  function send(e) {
    e.preventDefault();
    form.querySelectorAll('[aria-invalid]').forEach(function (f) { f.removeAttribute('aria-invalid'); });
    if (!form.querySelector('[name="media_use"]:checked')) return error('Please choose where you would like to use it.', form.querySelector('[name="media_use"]'));
    if (!form.elements.name.value.trim()) return error('Please add your name.', form.elements.name);
    if (!form.elements.email.value.trim() || !form.elements.email.checkValidity()) return error('Please add a valid email so Julie can reply.', form.elements.email);
    error('');
    var button = form.querySelector('.ask__send');
    button.disabled = true; button.textContent = 'Sending…';
    var ready = window.jsmGuard && window.jsmGuard.fresh ? window.jsmGuard.fresh(form) : Promise.resolve({});
    ready.then(function (check) {
      var data = new URLSearchParams(new FormData(form));
      Object.keys(check).forEach(function (k) { data.set(k, check[k]); });
      return fetch(form.getAttribute('action'), { method: 'POST', body: data, headers: { Accept: 'application/json' } });
    }).then(function (r) {
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error(j.errors && j.errors[0] ? j.errors[0].message : 'That did not go through. Please try again.'); });
      form.hidden = true;
      dialog.querySelector('.ask__media').hidden = true;
      var done = dialog.querySelector('.ask__done');
      done.hidden = false; done.focus();
      form.reset();
      if (typeof gtag === 'function') gtag('event', 'media_request', { media: info.link, page: location.pathname });
    }).catch(function (x) {
      error(x instanceof TypeError ? 'Could not reach the server. Please check your connection and try again.' : x.message);
    }).then(function () { button.disabled = false; button.textContent = 'Send request'; });
  }

  // info: { kind: 'video'|'photo', title, where, poster, link, by, done }
  window.jsmMediaRequest = function (what) {
    if (!dialog) make();
    info = what || {};
    opener = document.activeElement;
    var kind = info.kind || 'photo or video', set = function (n, v) { form.elements[n].value = v || ''; };
    form.hidden = false;
    dialog.querySelector('.ask__media').hidden = false;
    dialog.querySelector('.ask__done').hidden = true;
    dialog.querySelector('.ask__done button').textContent = kind === 'video' ? 'Keep watching' : 'Keep browsing';
    dialog.querySelector('#askTitle').textContent = 'Ask to use this ' + kind;
    dialog.querySelector('.ask__name').textContent = info.title || '';
    dialog.querySelector('.ask__where').textContent = info.where || '';
    var img = dialog.querySelector('.ask__media img');
    img.hidden = !info.poster;
    if (info.poster) img.src = info.poster;
    dialog.querySelector('.ask__note').textContent = info.by && info.by !== 'Julie Schatz' ? info.by + (kind === 'video' ? ' filmed this' : ' took this') + ', so his permission is needed too.' : 'Goes straight to Julie. Your email is only used to reply.';
    set('_loaded_at', Date.now()); set('page_url', location.origin + location.pathname);
    set('media_title', (kind === 'video' ? 'Video: ' : kind === 'photo' ? 'Photo: ' : '') + (info.title || 'on ' + location.pathname));
    set('media_link', info.link || location.href); set('media_by', info.by);
    error('');
    dialog.showModal();
    if (window.jsmGuard) window.jsmGuard.attach(form);
  };

  // The existing "Request a license" and copyright-notice links open it in place.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.pv-license, .mp-toast a, .ht-toast a');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    var q = function (box, s) { var n = box && box.querySelector(s); return n ? n.textContent.trim() : ''; };
    var pv = document.querySelector('.pv-dialog[open]'), ht = document.querySelector('.ht.is-open');
    var box = pv || ht, what = {};
    if (box) {
      var img = pv && pv.querySelector('.pv-stage img'), v = ht && ht.querySelector('video'), by = '';
      box.querySelectorAll('dt').forEach(function (d) { if (d.textContent === 'Credit' && d.nextElementSibling) by = d.nextElementSibling.textContent.trim(); });
      what = { kind: pv ? 'photo' : 'video', title: q(box, '.pv-title'), poster: img ? img.currentSrc || img.src : v ? v.poster : '', by: by, link: img ? img.src : v ? v.src : location.href };
      if (v) { v.pause(); }
    } else if (window.jsmClipInfo && window.jsmClipInfo()) what = window.jsmClipInfo();
    e.preventDefault(); e.stopPropagation();
    window.jsmMediaRequest(what);
  }, true);
})();
