/* Photo viewer for julieschatzmusic.com
   - Any <figure class="pv-figure"> with a .pv-open button opens a full-screen viewer.
   - Figures with the same data-pv-group page through together (arrows, keys, swipe).
   - The info panel reads like a museum label: title, description, place, date,
     credit, copyright, license, with "Request a license", "Share" (media-share.js)
     and "Copy credit line".
   - A figure with data-pv-courtesy="Owner" is someone else's photo shown with
     permission: the panel shows "Courtesy of Owner" and no copyright, license or
     licensing offer.
   - Right-click, drag-out and long-press save are blocked on protected photos and a
     short rights notice points to /photo-licensing/ instead.
   Without JavaScript the photos still show at full quality; only the viewer is missing. */
(function () {
  'use strict';
  var LICENSE_PAGE = '/photo-licensing/';
  var figures = [];
  var dialog, imgEl, titleEl, descEl, factsEl, countEl, prevBtn, nextBtn, infoBtn, licenseLink, copyBtn, shareBtn, copyNote;
  var group = [], index = 0, opener = null, toastTimer = 0;

  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (html != null) n.innerHTML = html;
    return n;
  }
  var ICON = {
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg>'
  };

  function build() {
    dialog = el('dialog', { 'class': 'pv-dialog', 'aria-label': 'Photo viewer' });
    var bar = el('div', { 'class': 'pv-bar' });
    countEl = el('span', { 'class': 'pv-count', 'aria-live': 'polite' });
    infoBtn = el('button', { type: 'button', 'class': 'pv-btn', 'aria-pressed': 'true', 'aria-controls': 'pv-info' }, ICON.info + '<span class="pv-btn-label">Photo info</span>');
    var closeBtn = el('button', { type: 'button', 'class': 'pv-btn', 'aria-label': 'Close photo viewer' }, ICON.close);
    bar.append(countEl, infoBtn, closeBtn);

    var stage = el('div', { 'class': 'pv-stage' });
    imgEl = el('img', { alt: '', decoding: 'async', draggable: 'false' });
    prevBtn = el('button', { type: 'button', 'class': 'pv-btn pv-nav pv-prev', 'aria-label': 'Previous photo' }, ICON.prev);
    nextBtn = el('button', { type: 'button', 'class': 'pv-btn pv-nav pv-next', 'aria-label': 'Next photo' }, ICON.next);
    stage.append(imgEl, prevBtn, nextBtn);

    var info = el('aside', { 'class': 'pv-info', id: 'pv-info', 'aria-label': 'Photo information' });
    titleEl = el('h2', { 'class': 'pv-title' });
    descEl = el('p', { 'class': 'pv-desc' });
    factsEl = el('dl', { 'class': 'pv-facts' });
    var actions = el('div', { 'class': 'pv-actions' });
    licenseLink = el('a', { 'class': 'pv-license', href: LICENSE_PAGE + '#request' }, 'Request a license');
    copyBtn = el('button', { type: 'button', 'class': 'pv-btn' }, 'Copy credit line');
    shareBtn = el('button', { type: 'button', 'class': 'ms-btn', 'data-share': '', 'aria-expanded': 'false' }, (window.jsmShareIcon || '') + 'Share');
    shareBtn.shareInfo = function () { var p = data(group[index]); return { url: p.page, title: p.title + (p.credit === 'Julie Schatz' ? ' | Julie Schatz' : ' | Photo: ' + p.credit), image: p.full, kind: 'photo', own: p.credit === 'Julie Schatz' }; };
    actions.append(licenseLink, shareBtn, copyBtn);
    copyNote = el('p', { 'class': 'pv-note' });
    info.append(titleEl, descEl, factsEl, actions, copyNote);

    dialog.append(bar, stage, info);
    document.body.appendChild(dialog);

    closeBtn.addEventListener('click', close);
    prevBtn.addEventListener('click', function () { go(-1); });
    nextBtn.addEventListener('click', function () { go(1); });
    infoBtn.addEventListener('click', toggleInfo);
    copyBtn.addEventListener('click', copyCredit);
    dialog.addEventListener('close', onClosed);
    dialog.addEventListener('cancel', function () { /* Esc: native close, focus restored in onClosed */ });
    dialog.addEventListener('click', function (e) { if (e.target === dialog || e.target === stage) close(); });
    dialog.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { go(-1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { go(1); e.preventDefault(); }
      else if (e.key === 'i' || e.key === 'I') { toggleInfo(); }
    });
    // Swipe between photos on touch screens.
    var x0 = null, y0 = null;
    stage.addEventListener('touchstart', function (e) { if (e.touches.length === 1) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1);
    }, { passive: true });
    if (window.matchMedia('(max-width: 900px)').matches) setInfo(false);
  }

  function data(fig) {
    var img = fig.querySelector('img');
    var d = fig.dataset;
    return {
      full: d.pvFull || img.currentSrc || img.src,
      w: d.pvW, h: d.pvH,
      title: d.pvTitle || (fig.querySelector('figcaption') || {}).textContent || '',
      desc: img.getAttribute('alt') || '',
      place: d.pvPlace, date: d.pvDate, type: d.pvType,
      courtesy: d.pvCourtesy || '',
      credit: d.pvCourtesy ? 'Courtesy of ' + d.pvCourtesy : (d.pvCredit || 'Julie Schatz'),
      rights: d.pvRights || '\u00a9 Julie Schatz. All rights reserved.',
      license: d.pvLicense || LICENSE_PAGE,
      acquire: d.pvAcquire || (LICENSE_PAGE + '#request'),
      page: d.pvPage || (location.origin + location.pathname),
      // The photo's own archive page, unless the viewer is already on it.
      record: d.pvPage && d.pvPage.replace(/^https?:\/\/[^/]+/, '') !== location.pathname ? d.pvPage.replace(/^https?:\/\/[^/]+/, '') : ''
    };
  }

  function fmtDate(s) {
    if (!s) return '';
    var p = s.split('-'), months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    if (p.length === 1) return p[0];
    if (p.length === 2) return months[+p[1] - 1] + ' ' + p[0];
    return months[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0];
  }

  function row(label, value, href) {
    if (!value) return '';
    var v = href ? '<a href="' + href + '">' + value + '</a>' : value;
    return '<dt>' + label + '</dt><dd>' + v + '</dd>';
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function show(i, animate) {
    index = (i + group.length) % group.length;
    var p = data(group[index]);
    var apply = function () {
      imgEl.src = p.full;
      imgEl.alt = p.desc;
      if (p.w && p.h) { imgEl.width = +p.w; imgEl.height = +p.h; }
      imgEl.classList.remove('pv-swap');
    };
    if (animate && !reduced()) { imgEl.classList.add('pv-swap'); setTimeout(apply, 140); } else apply();
    titleEl.textContent = p.title;
    descEl.textContent = p.desc;
    factsEl.innerHTML =
      row('Event', escapeHtml(p.type || '')) +
      row('Place', escapeHtml(p.place || '')) +
      row('Date', escapeHtml(fmtDate(p.date))) +
      row('Credit', escapeHtml(p.credit)) +
      (p.courtesy ? '' :
        row('Copyright', escapeHtml(p.rights)) +
        row('License', 'Rights managed, permission required', p.license) +
        row('Record', p.record ? 'This photo\u2019s page in the archive' : '', p.record));
    licenseLink.href = p.acquire;
    licenseLink.hidden = !!p.courtesy;
    shareBtn.hidden = !!p.courtesy; // someone else's photo: not ours to pass around
    document.dispatchEvent(new Event('jsm:media'));
    if (p.courtesy) dialog.setAttribute("data-pv-courtesy", p.courtesy); else dialog.removeAttribute("data-pv-courtesy");
    copyNote.textContent = p.courtesy
      ? 'Shown here with permission from ' + p.courtesy + '. This photo is not offered for licensing.'
      : 'Press and editorial use needs written permission and this credit line.';
    countEl.textContent = group.length > 1 ? (index + 1) + ' of ' + group.length : '';
    prevBtn.hidden = nextBtn.hidden = group.length < 2;
    // Warm the next photo so paging feels instant.
    if (group.length > 1) { var n = new Image(); n.src = data(group[(index + 1) % group.length]).full; }
  }

  function open(fig) {
    if (!dialog) build();
    var g = fig.dataset.pvGroup;
    group = g ? figures.filter(function (f) { return f.dataset.pvGroup === g; }) : [fig];
    opener = fig.querySelector('.pv-open');
    show(group.indexOf(fig), false);
    document.documentElement.classList.add('pv-lock');
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    (group.length > 1 ? nextBtn : dialog.querySelector('.pv-bar .pv-btn:last-child')).focus({ preventScroll: true });
  }
  function close() { if (dialog && dialog.open) { if (dialog.close) dialog.close(); else { dialog.removeAttribute('open'); onClosed(); } } }
  function onClosed() {
    document.documentElement.classList.remove('pv-lock');
    if (opener) opener.focus({ preventScroll: true });
  }
  function go(step) { if (group.length > 1) show(index + step, true); }
  function setInfo(on) { dialog.classList.toggle('pv-info-closed', !on); infoBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  function toggleInfo() { setInfo(dialog.classList.contains('pv-info-closed')); }
  function reduced() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }

  function copyCredit() {
    var p = data(group[index]);
    var line = p.courtesy
      ? '"' + p.title + '". Photo courtesy of ' + p.courtesy + '.'
      : '"' + p.title + '". Photo: ' + p.credit + '. ' + p.rights + ' ' + p.page;
    var done = function () { copyBtn.textContent = 'Credit line copied'; copyBtn.classList.add('pv-copied'); setTimeout(function () { copyBtn.textContent = 'Copy credit line'; copyBtn.classList.remove('pv-copied'); }, 2200); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(line).then(done, function () {});
  }

  // ── Rights protection ──
  // Right-click, drag and long-press protection (and its copyright notice)
  // lives in assets/js/media-protect.js, which loads on every page through
  // global-inquire-cta.js.

  function init() {
    figures = Array.prototype.slice.call(document.querySelectorAll('.pv-figure'));
    figures.forEach(function (fig) {
      var btn = fig.querySelector('.pv-open');
      var img = fig.querySelector('img');
      if (img) img.setAttribute('draggable', 'false');
      if (btn) btn.addEventListener('click', function () { open(fig); });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
