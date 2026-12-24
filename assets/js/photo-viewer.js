/* Photo viewer for julieschatzmusic.com
   - Any <figure class="pv-figure"> with a .pv-open button opens the full-window viewer.
   - So does any photo-archive tile: <a class="pa-tile" data-pv-full="..."> stays a plain
     link to the photo's own page for search engines, new tabs and no-JavaScript visitors.
   - Photos with the same data-pv-group page through together (arrows, keys, swipe, and
     a row of thumbnails under the photo).
   - Select the photo (or press Z) to zoom to full size, then drag or scroll around it.
   - The info panel reads like a museum label: title, description, event, place, date,
     credit, copyright, license, with "Check your date", "Request a license"
     (media-request.js), "Share" (media-share.js) and "Copy credit line".
   - data-pv-courtesy="Owner" is someone else's photo shown with permission: the panel
     shows "Courtesy of Owner" and no copyright, license or licensing offer.
   - Right-click, drag-out and long-press save are blocked by media-protect.js.
   Without JavaScript the photos still show at full quality; only the viewer is missing. */
(function () {
  'use strict';
  var LICENSE_PAGE = '/photo-licensing/';
  var figures = [];
  var dialog, stage, view, glow, film, imgEl, titleEl, descEl, factsEl, countEl, prevBtn, nextBtn, zoomBtn, dateLink, licenseLink, copyBtn, shareBtn, copyNote;
  var group = [], index = 0, opener = null, swapTimer = 0, warm = {};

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
    zoomIn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5M11 8.2v5.6M8.2 11h5.6"/></svg>',
    zoomOut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5M8.2 11h5.6"/></svg>'
  };

  function build() {
    dialog = el('dialog', { 'class': 'pv-dialog', 'aria-label': 'Photo viewer' });
    glow = el('img', { 'class': 'pv-glow', alt: '', 'aria-hidden': 'true' });

    stage = el('div', { 'class': 'pv-stage' });
    view = el('div', { 'class': 'pv-view' });
    imgEl = el('img', { alt: '', decoding: 'async', draggable: 'false' });
    view.append(imgEl);
    zoomBtn = el('button', { type: 'button', 'class': 'pv-btn pv-zoom', 'aria-pressed': 'false' });
    film = el('div', { 'class': 'pv-film', role: 'group', 'aria-label': 'Photos in this set' });
    stage.append(view, zoomBtn, film);

    var info = el('aside', { 'class': 'pv-info', id: 'pv-info', 'aria-label': 'About this photo' });
    var navs = el('div', { 'class': 'pv-navs' });
    prevBtn = el('button', { type: 'button', 'class': 'pv-btn pv-nav', 'aria-label': 'Previous photo' }, ICON.prev);
    nextBtn = el('button', { type: 'button', 'class': 'pv-btn pv-nav', 'aria-label': 'Next photo' }, ICON.next);
    navs.append(prevBtn, nextBtn);
    countEl = el('p', { 'class': 'pv-count', 'aria-live': 'polite' });
    titleEl = el('h2', { 'class': 'pv-title' });
    descEl = el('p', { 'class': 'pv-desc' });
    factsEl = el('dl', { 'class': 'pv-facts' });
    var actions = el('div', { 'class': 'pv-actions' });
    dateLink = el('a', { 'class': 'pv-date', href: '/#inquire' }, 'Check your date');
    licenseLink = el('a', { 'class': 'pv-license', href: LICENSE_PAGE + '#request' }, 'Request a license');
    copyBtn = el('button', { type: 'button', 'class': 'pv-btn' }, 'Copy credit line');
    shareBtn = el('button', { type: 'button', 'class': 'ms-btn', 'data-share': '', 'aria-expanded': 'false' }, (window.jsmShareIcon || '') + 'Share');
    shareBtn.shareInfo = function () { var p = data(group[index]); return { url: p.page, title: p.title + (p.credit === 'Julie Schatz' ? ' | Julie Schatz' : ' | Photo: ' + p.credit), image: p.full, kind: 'photo', own: p.credit === 'Julie Schatz' }; };
    actions.append(dateLink, licenseLink, shareBtn, copyBtn);
    copyNote = el('p', { 'class': 'pv-note' });
    info.append(navs, countEl, titleEl, descEl, factsEl, actions, copyNote);

    var closeBtn = el('button', { type: 'button', 'class': 'pv-btn pv-close', 'aria-label': 'Close photo viewer' }, ICON.close);
    dialog.append(glow, stage, info, closeBtn);
    document.body.appendChild(dialog);

    closeBtn.addEventListener('click', close);
    prevBtn.addEventListener('click', function () { go(-1); });
    nextBtn.addEventListener('click', function () { go(1); });
    zoomBtn.addEventListener('click', function () { zoom(!zoomed()); });
    copyBtn.addEventListener('click', copyCredit);
    // The inquiry form is a pop-up of its own, so this one steps aside first.
    dateLink.addEventListener('click', function (e) { if (!(e.metaKey || e.ctrlKey || e.shiftKey)) close(); });
    dialog.addEventListener('close', onClosed);
    dialog.addEventListener('cancel', function (e) { if (zoomed()) { e.preventDefault(); zoom(false); } });
    dialog.addEventListener('click', function (e) { if (e.target === dialog || e.target === stage || (e.target === view && !zoomed())) close(); });
    dialog.addEventListener('keydown', function (e) {
      if (zoomed() && /^Arrow/.test(e.key)) return; // arrows scroll the zoomed photo
      if (e.key === 'ArrowLeft') { go(-1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { go(1); e.preventDefault(); }
      else if ((e.key === 'z' || e.key === 'Z') && !e.metaKey && !e.ctrlKey) zoom(!zoomed());
    });

    // Select the photo to zoom in on that spot; drag to look around; select again to zoom out.
    var from = null, moved = false;
    view.addEventListener('pointerdown', function (e) {
      moved = false;
      if (!zoomed() || e.pointerType !== 'mouse' || e.button) return;
      from = { x: e.clientX, y: e.clientY, l: view.scrollLeft, t: view.scrollTop };
      view.setPointerCapture(e.pointerId); e.preventDefault();
    });
    view.addEventListener('pointermove', function (e) {
      if (!from) return;
      var dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
      view.scrollLeft = from.l - dx; view.scrollTop = from.t - dy;
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { view.addEventListener(n, function () { from = null; }); });
    view.addEventListener('click', function (e) {
      if (moved) { moved = false; return; }
      if (zoomed()) { zoom(false); return; }
      if (e.target !== imgEl) return;
      var r = imgEl.getBoundingClientRect();
      zoom(true, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    });

    // Swipe between photos on touch screens.
    var x0 = null, y0 = null;
    view.addEventListener('touchstart', function (e) { x0 = null; if (e.touches.length === 1 && !zoomed()) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, { passive: true });
    view.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  function zoomed() { return dialog.classList.contains('pv-zoomed'); }
  function zoom(on, fx, fy) {
    var w = imgEl.clientWidth;
    dialog.classList.toggle('pv-zoomed', on);
    imgEl.style.width = on ? Math.round(Math.max(imgEl.naturalWidth, w * 1.8)) + 'px' : '';
    if (on) {
      view.scrollLeft = imgEl.offsetWidth * (fx == null ? 0.5 : fx) - view.clientWidth / 2;
      view.scrollTop = imgEl.offsetHeight * (fy == null ? 0.5 : fy) - view.clientHeight / 2;
    }
    zoomBtn.innerHTML = (on ? ICON.zoomOut : ICON.zoomIn) + '<span>' + (on ? 'Zoom out' : 'Zoom in') + '</span>';
    zoomBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function thumbs() {
    film.textContent = '';
    film.hidden = group.length < 2;
    if (group.length < 2) return;
    group.forEach(function (fig, i) {
      var p = data(fig), b = el('button', { type: 'button', 'aria-label': 'Photo ' + (i + 1) + ': ' + p.title });
      var t = el('img', { alt: '', decoding: 'async', draggable: 'false', src: p.thumb });
      b.appendChild(t);
      b.addEventListener('click', function () { if (i !== index) show(i, true); });
      film.appendChild(b);
    });
  }

  function data(fig) {
    var img = fig.querySelector('img');
    var d = fig.dataset;
    return {
      full: d.pvFull || img.currentSrc || img.src,
      thumb: img.currentSrc || img.src,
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
    return '<div><dt>' + label + '</dt><dd>' + v + '</dd></div>';
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function show(i, animate) {
    index = (i + group.length) % group.length;
    var p = data(group[index]), at = index;
    if (zoomed()) zoom(false);
    var apply = function () {
      if (at !== index) return; // a newer photo was picked meanwhile
      if (p.w && p.h) { imgEl.width = +p.w; imgEl.height = +p.h; }
      // The page's own copy shows at once; the full-size file takes over when it is ready.
      imgEl.src = warm[p.full] ? p.full : p.thumb;
      imgEl.alt = p.desc;
      imgEl.classList.remove('pv-swap');
      if (!warm[p.full]) ready(p.full, function () { if (at === index) imgEl.src = p.full; });
    };
    clearTimeout(swapTimer);
    if (animate && !reduced()) { imgEl.classList.add('pv-swap'); swapTimer = setTimeout(apply, 140); } else apply();
    glow.src = p.thumb;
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
        row('Record', p.record ? 'Open this photo\u2019s page' : '', p.record));
    licenseLink.href = p.acquire;
    licenseLink.hidden = !!p.courtesy;
    shareBtn.hidden = !!p.courtesy; // someone else's photo: not ours to pass around
    document.dispatchEvent(new Event('jsm:media'));
    if (p.courtesy) dialog.setAttribute("data-pv-courtesy", p.courtesy); else dialog.removeAttribute("data-pv-courtesy");
    copyNote.textContent = p.courtesy
      ? 'Shown here with permission from ' + p.courtesy + '. This photo is not offered for licensing.'
      : 'Press and editorial use needs written permission and this credit line.';
    countEl.textContent = group.length > 1 ? 'Photo ' + (index + 1) + ' of ' + group.length : '';
    prevBtn.parentNode.hidden = group.length < 2;
    film.querySelectorAll('button').forEach(function (b, n) {
      if (n === index) { b.setAttribute('aria-current', 'true'); film.scrollLeft = b.offsetLeft - (film.clientWidth - b.offsetWidth) / 2; }
      else b.removeAttribute('aria-current');
    });
    // Warm the next photo so paging feels instant.
    if (group.length > 1) ready(data(group[(index + 1) % group.length]).full);
  }
  function ready(src, then) {
    var n = new Image();
    n.onload = function () { warm[src] = true; if (then) then(); };
    n.src = src;
  }

  function open(fig) {
    if (!dialog) build();
    var g = fig.dataset.pvGroup;
    group = g ? figures.filter(function (f) { return f.dataset.pvGroup === g; }) : [fig];
    opener = fig.querySelector('.pv-open') || fig;
    zoom(false);
    thumbs();
    document.documentElement.classList.add('pv-lock');
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    show(group.indexOf(fig), false);
    dialog.scrollTop = 0;
    (group.length > 1 ? nextBtn : dialog.querySelector('.pv-close')).focus({ preventScroll: true });
  }
  function close() { if (dialog && dialog.open) { if (dialog.close) dialog.close(); else { dialog.removeAttribute('open'); onClosed(); } } }
  function onClosed() {
    document.documentElement.classList.remove('pv-lock');
    if (opener) opener.focus({ preventScroll: true });
  }
  function go(step) { if (group.length > 1) show(index + step, true); }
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
    figures = Array.prototype.slice.call(document.querySelectorAll('.pv-figure, a[data-pv-full]'));
    figures.forEach(function (fig) {
      var btn = fig.querySelector('.pv-open');
      var img = fig.querySelector('img');
      if (img) img.setAttribute('draggable', 'false');
      if (btn) btn.addEventListener('click', function () { open(fig); });
      else if (fig.href) fig.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button || !window.HTMLDialogElement) return;
        e.preventDefault(); open(fig);
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
