// Highlight theater: tapping a Performance Highlights card opens the clip in a
// full-window player sized to the visitor's screen and starts it playing.
// Arrows, swipe and the keyboard move between clips; a finished clip rolls on to
// the next. Styles: assets/css/highlight-theater.css.
//
// Every clip also carries its own rights record, like the photo viewer: a
// "Video info" panel with a description of what the clip shows, the event,
// place and date, the credit, the copyright notice and the license terms, plus
// "Request a license" and "Copy credit line". Each card supplies them through
// data-v-title, data-v-desc, data-v-type, data-v-place, data-v-date and,
// when someone other than Julie owns the clip, data-v-credit / data-v-rights /
// data-v-license / data-v-acquire.
//
// Clips hosted here carry their real sound as bars, on the card and as the scrub
// bar, like every other clip on the site (assets/data/clip-waves.json, drawn by
// scripts/build-clip-waves.js). Clips still on Vimeo have no wave to show.
(function () {
  'use strict';

  var cards = Array.prototype.slice.call(document.querySelectorAll('#carouselTrack .video-card[data-mp4], #carouselTrack .video-card[data-vimeo]'));
  if (!cards.length) return;

  var RIGHTS = {
    credit: 'Julie Schatz',
    rights: '\u00a9 Julie Schatz. All rights reserved.',
    license: '/photo-licensing/',
    acquire: '/photo-licensing/#request'
  };
  var clips = cards.map(function (card) {
    var img = card.querySelector('img');
    var cap = card.querySelector('.video-caption');
    var d = card.dataset;
    return {
      title: d.vTitle || (cap ? cap.textContent.trim() : '') || 'Performance highlight',
      desc: d.vDesc || (img && img.getAttribute('alt')) || '',
      type: d.vType || '',
      place: d.vPlace || '',
      date: d.vDate || '',
      credit: d.vCredit || RIGHTS.credit,
      rights: d.vRights || RIGHTS.rights,
      license: d.vLicense || RIGHTS.license,
      acquire: d.vAcquire || RIGHTS.acquire,
      mp4: card.getAttribute('data-mp4'),
      vimeo: card.getAttribute('data-vimeo'),
      poster: card.getAttribute('data-poster') || (img && img.getAttribute('src')) || '',
      venue: cap ? cap.textContent.trim() : '',
      label: (card.getAttribute('aria-label') || '').replace(/^Play video\s*[·:]?\s*/i, '')
    };
  });

  var ICON = {
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5L8 12l6.5 6.5"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5.5L16 12l-6.5 6.5"/></svg>',
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>'
  };
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function fmtDate(t) {
    if (!t) return '';
    var p = t.split('-'), months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    if (p.length === 1) return p[0];
    if (p.length === 2) return months[+p[1] - 1] + ' ' + p[0];
    return months[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0];
  }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html) n.innerHTML = html;
    return n;
  }
  function navBtn(dir) {
    var b = el('button', 'ht-btn ht-nav', dir < 0 ? ICON.prev : ICON.next);
    b.type = 'button';
    b.setAttribute('aria-label', dir < 0 ? 'Previous clip' : 'Next clip');
    b.addEventListener('click', function () { go(index + dir); });
    return b;
  }
  var waves = {};
  function bars(list) {
    return '<svg viewBox="0 0 ' + list.length * 4 + ' 100" preserveAspectRatio="none" aria-hidden="true">' + list.map(function (h, i) {
      return '<rect x="' + (i * 4 + 0.75) + '" y="' + (100 - h) / 2 + '" width="2.5" height="' + h + '"/>';
    }).join('') + '</svg>';
  }
  function waveHtml(src) {
    var list = (waves[src] || {}).w;
    if (!list || !list.length) { list = []; for (var k = 0; k < 56; k++) list.push(18); }
    return '<span class="ht-wave">' + bars(list) + '</span><span class="ht-wave ht-wave--done">' + bars(list) + '</span>';
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  var root = el('div', 'ht');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Performance highlights');
  var glow = el('img', 'ht-glow');
  glow.alt = '';
  glow.setAttribute('aria-hidden', 'true');
  var top = el('div', 'ht-top');
  var count = el('span', 'ht-count');
  count.setAttribute('aria-live', 'polite');
  var close = el('button', 'ht-btn', ICON.close);
  close.type = 'button';
  close.setAttribute('aria-label', 'Close video');
  var stage = el('div', 'ht-stage');
  var frame = el('div', 'ht-frame');
  var bottom = el('div', 'ht-bottom');
  var caption = el('div', 'ht-caption');
  var venue = el('span', 'ht-venue');
  var actions = el('div', 'ht-actions');
  var infoBtn = el('button', 'ht-btn ht-info-btn', ICON.info);
  infoBtn.type = 'button';
  infoBtn.setAttribute('aria-label', 'Video info');
  infoBtn.setAttribute('aria-controls', 'htInfo');
  infoBtn.setAttribute('aria-pressed', 'false');
  var panel = el('aside', 'ht-info');
  panel.id = 'htInfo';
  panel.setAttribute('aria-label', 'About this video');
  panel.innerHTML = '<h2 class="pv-title ht-info-title"></h2><p class="pv-desc" id="htDesc"></p><dl class="pv-facts"></dl>' +
    '<div class="ht-speed" role="group" aria-label="Speed"><span>Speed</span><button type="button" data-speed="1">Normal</button><button type="button" data-speed="0.75">Slower</button><button type="button" data-speed="0.5">Slow motion</button></div>' +
    '<div class="pv-actions"><a class="pv-license" href="/photo-licensing/#request">Ask to use this video</a>' +
    '<button type="button" class="ms-btn" data-share aria-expanded="false">Share</button>' +
    '<button type="button" class="pv-btn ht-copy">Copy credit line</button></div>' +
    '<p class="pv-note">Press and editorial use needs written permission and this credit line.</p>';
  var pTitle = panel.querySelector('.ht-info-title'), pDesc = panel.querySelector('#htDesc'),
    pFacts = panel.querySelector('.pv-facts'), pLicense = panel.querySelector('.pv-license'), pCopy = panel.querySelector('.ht-copy');
  var shareBtn = panel.querySelector('[data-share]');
  shareBtn.shareInfo = function () {
    var c = clips[index], f = waves[c.mp4] || {};
    return { url: f.page || '/#highlights', title: c.title, image: c.poster, kind: 'video', own: c.credit === 'Julie Schatz' };
  };
  var speedRow = panel.querySelector('.ht-speed'), speeds = speedRow.querySelectorAll('button'), speed = 1;
  function setSpeed(v) {
    speed = v;
    var m = frame.querySelector('video');
    if (m) m.playbackRate = v;
    speeds.forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.speed === v)); });
  }
  speeds.forEach(function (b) { b.addEventListener('click', function () { setSpeed(+b.dataset.speed); }); });
  // The request form opens over the player; the clip waits and then carries on.
  pLicense.addEventListener('click', function (e) {
    if (!window.jsmMediaRequest) return;
    e.preventDefault();
    var c = clips[index], m = frame.querySelector('video'), was = m && !m.paused;
    if (m) m.pause();
    window.jsmMediaRequest({ kind: 'video', title: c.title, where: [c.type, c.place].filter(Boolean).join(', '), poster: c.poster, by: c.credit,
      link: 'https://julieschatzmusic.com/#highlights', done: function () { if (was && open && m.isConnected) m.play(); } });
  });
  var toast = el('div', 'ht-toast');
  toast.setAttribute('role', 'status');
  var hint = el('span', 'ht-hint');
  var navs = [[navBtn(-1), navBtn(1)], [navBtn(-1), navBtn(1)]]; // beside the frame, and in the bottom bar

  actions.appendChild(infoBtn); actions.appendChild(close);
  top.appendChild(count); top.appendChild(actions);
  stage.appendChild(navs[0][0]); stage.appendChild(frame); stage.appendChild(navs[0][1]);
  caption.appendChild(venue); caption.appendChild(hint);
  bottom.appendChild(navs[1][0]); bottom.appendChild(caption); bottom.appendChild(navs[1][1]);
  root.appendChild(glow); root.appendChild(top); root.appendChild(stage); root.appendChild(bottom); root.appendChild(panel); root.appendChild(toast);

  // The info panel starts open where there is room beside the clip, closed on phones.
  function setInfo(on) { root.classList.toggle('has-info', on); infoBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  infoBtn.addEventListener('click', function () { setInfo(!root.classList.contains('has-info')); });
  function row(k, v, href) {
    if (!v) return '';
    return '<dt>' + k + '</dt><dd>' + (href ? '<a href="' + esc(href) + '">' + esc(v) + '</a>' : esc(v)) + '</dd>';
  }
  function paintInfo(c) {
    var f = waves[c.mp4] || {};
    document.dispatchEvent(new Event('jsm:media'));
    shareBtn.innerHTML = (window.jsmShareIcon || '') + 'Share';
    pTitle.textContent = c.title;
    pDesc.textContent = c.desc;
    pFacts.innerHTML = row('Who', f.who) + row('What', f.what || c.type) + row('When', f.when || fmtDate(c.date)) + row('Where', f.where || c.place) + row('Length', f.d && clock(f.d)) +
      row('Credit', c.credit) + row('Copyright', c.rights) + row('License', 'Rights managed, permission required', c.license);
    pLicense.href = c.acquire;
    speedRow.hidden = !c.mp4;
  }
  pCopy.addEventListener('click', function () {
    var c = clips[index];
    var line = '"' + c.title + '". Video: ' + c.credit + '. ' + c.rights + ' https://julieschatzmusic.com/#highlights';
    var done = function () { pCopy.textContent = 'Credit line copied'; pCopy.classList.add('pv-copied'); setTimeout(function () { pCopy.textContent = 'Copy credit line'; pCopy.classList.remove('pv-copied'); }, 2200); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(line).then(done, function () {});
  });
  // Right-click or long-press on a clip: the rights notice instead of "Save video as".
  var toastTimer = 0;
  function notice() {
    toast.innerHTML = 'Videos on this site are copyrighted. To use one, see <a href="/photo-licensing/">licensing</a>.';
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('is-on'); }, 4200);
  }
  frame.addEventListener('contextmenu', function (e) { e.preventDefault(); notice(); });

  var index = 0, open = false, opener = null, pushed = false, swapTimer = 0;

  // Julie's own player shell for the clips hosted on this site: her mark in the
  // corner and her controls, instead of the browser's default video bar.
  var SHELL_ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
    sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>',
    muted: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm18.3-.9-1.4-1.4L17 9.6l-2.9-2.9-1.4 1.4 2.9 2.9-2.9 2.9 1.4 1.4 2.9-2.9 2.9 2.9 1.4-1.4-2.9-2.9z"/></svg>',
    full: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h5v2H7v3H5V5zm9 0h5v5h-2V7h-3V5zM5 14h2v3h3v2H5v-5zm12 0h2v5h-5v-2h3v-3z"/></svg>'
  };
  function clock(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

  function shell(video, src) {
    var wrap = el('div', 'ht-shell show-ui');
    var brand = el('div', 'ht-brand', '<img src="/assets/email/logo-ivory.png" alt=""><span>Julie Schatz Music</span>');
    var tap = el('div', 'ht-tap');
    var big = el('button', 'ht-big', SHELL_ICON.play);
    var bar = el('div', 'ht-bar');
    var toggle = el('button', 'ht-ctl', SHELL_ICON.pause);
    var track = el('div', 'ht-track', waveHtml(src));
    var time = el('span', 'ht-time', '0:00');
    var mute = el('button', 'ht-ctl', SHELL_ICON.sound);
    var full = el('button', 'ht-ctl', SHELL_ICON.full);
    big.type = toggle.type = mute.type = full.type = 'button';
    big.setAttribute('aria-label', 'Play');
    mute.setAttribute('aria-label', 'Mute');
    full.setAttribute('aria-label', 'Full screen');
    track.setAttribute('role', 'slider');
    track.setAttribute('tabindex', '0');
    track.setAttribute('aria-label', 'Seek');
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', '100');
    brand.setAttribute('aria-hidden', 'true');
    if (!(root.requestFullscreen || root.webkitRequestFullscreen || video.webkitEnterFullscreen)) full.hidden = true;
    bar.appendChild(toggle); bar.appendChild(track); bar.appendChild(time); bar.appendChild(mute); bar.appendChild(full);
    wrap.appendChild(tap); wrap.appendChild(brand); wrap.appendChild(big); wrap.appendChild(bar);
    frame.appendChild(wrap);

    var hideTimer = 0, dragging = false;
    function showUi() {
      wrap.classList.add('show-ui');
      clearTimeout(hideTimer);
      hideTimer = setTimeout(function () { if (!video.paused && !dragging && !bar.contains(document.activeElement)) wrap.classList.remove('show-ui'); }, 2600);
    }
    function paint() {
      var playing = !video.paused && !video.ended;
      wrap.classList.toggle('is-paused', !playing);
      toggle.innerHTML = playing ? SHELL_ICON.pause : SHELL_ICON.play;
      toggle.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      mute.innerHTML = video.muted ? SHELL_ICON.muted : SHELL_ICON.sound;
      mute.setAttribute('aria-label', video.muted ? 'Unmute' : 'Mute');
      if (!playing) wrap.classList.add('show-ui');
    }
    wrap.redraw = function () { track.innerHTML = waveHtml(src); paintTime(); };
    function paintTime() {
      var d = video.duration || 0, f = d ? Math.min(1, video.currentTime / d) : 0;
      track.lastChild.style.clipPath = 'inset(0 ' + (100 - f * 100) + '% 0 0)';
      time.textContent = clock(video.currentTime) + ' / ' + clock(d);
      track.setAttribute('aria-valuenow', String(Math.round(f * 100)));
      track.setAttribute('aria-valuetext', clock(video.currentTime) + ' of ' + clock(d));
    }
    function loop() { if (!dragging) paintTime(); if (!video.paused && video.isConnected) requestAnimationFrame(loop); }
    video.addEventListener('play', loop);
    function togglePlay() { if (video.paused || video.ended) { var p = video.play(); if (p && p.catch) p.catch(function () {}); } else video.pause(); }

    ['play', 'playing', 'pause', 'ended', 'volumechange'].forEach(function (ev) { video.addEventListener(ev, paint); });
    video.addEventListener('playing', function () { wrap.classList.remove('is-waiting'); showUi(); });
    video.addEventListener('waiting', function () { wrap.classList.add('is-waiting'); });
    video.addEventListener('loadedmetadata', paintTime);

    tap.addEventListener('click', function (e) {
      // On touch, the first tap on a playing clip only brings the controls back.
      var touch = e.pointerType ? e.pointerType !== 'mouse' : false;
      if (touch && !video.paused && !wrap.classList.contains('show-ui')) { showUi(); return; }
      togglePlay(); showUi();
    });
    wrap.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') showUi(); });
    bar.addEventListener('focusin', showUi);
    big.addEventListener('click', togglePlay);
    toggle.addEventListener('click', function () { togglePlay(); showUi(); });
    mute.addEventListener('click', function () { video.muted = !video.muted; showUi(); });
    full.addEventListener('click', function () {
      var fs = document.fullscreenElement || document.webkitFullscreenElement;
      if (fs) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else if (root.requestFullscreen || root.webkitRequestFullscreen) (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
      else video.webkitEnterFullscreen(); // iPhone: its own full-screen player
      showUi();
    });

    function seek(clientX) {
      var r = track.getBoundingClientRect(), d = video.duration || 0;
      if (!d) return;
      video.currentTime = Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * d;
      paintTime();
    }
    track.addEventListener('pointerdown', function (e) { dragging = true; track.classList.add('is-dragging'); track.setPointerCapture(e.pointerId); seek(e.clientX); });
    track.addEventListener('pointermove', function (e) { if (dragging) seek(e.clientX); });
    function endDrag() { dragging = false; track.classList.remove('is-dragging'); showUi(); }
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    track.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); e.stopPropagation();
      video.currentTime = Math.min(video.duration || 0, Math.max(0, video.currentTime + (e.key === 'ArrowRight' ? 5 : -5)));
    });
    paint();
    showUi();
  }

  function mount(i) {
    var c = clips[i], media;
    frame.innerHTML = '';
    if (c.mp4) {
      media = document.createElement('video');
      media.src = c.mp4;
      if (c.poster) media.poster = c.poster;
      media.controls = false; // Julie's own player shell below replaces the browser's controls
      media.autoplay = true;
      media.playsInline = true;
      media.setAttribute('playsinline', '');
      media.setAttribute('controlslist', 'nodownload noremoteplayback');
      media.setAttribute('disablepictureinpicture', '');
      media.preload = 'auto';
      media.setAttribute('aria-label', c.title);
      media.setAttribute('aria-describedby', 'htDesc');
      media.addEventListener('ended', function () { if (open && index < clips.length - 1) go(index + 1); });
    } else {
      media = document.createElement('iframe');
      media.src = 'https://player.vimeo.com/video/' + c.vimeo + '?title=0&byline=0&portrait=0&badge=0&autopause=0&dnt=1&autoplay=1&playsinline=1';
      media.allow = 'autoplay; fullscreen; picture-in-picture';
      media.allowFullscreen = true;
      media.title = c.title;
    }
    frame.appendChild(media);
    if (c.mp4) { shell(media, c.mp4); setSpeed(speed); var p = media.play(); if (p && p.catch) p.catch(function () {}); }

    glow.src = c.poster;
    count.innerHTML = pad(i + 1) + '<small>/ ' + pad(clips.length) + '</small>';
    venue.textContent = c.venue || c.title;
    paintInfo(c);
    var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    hint.textContent = i < clips.length - 1 ? (touch ? 'Swipe for the next clip' : 'Arrow keys for the next clip') : 'Last clip';
    navs.forEach(function (pair) { pair[0].disabled = i === 0; pair[1].disabled = i === clips.length - 1; });
    if (typeof gtag === 'function') gtag('event', 'video_play', { video_id: c.mp4 || ('vimeo:' + c.vimeo), page: location.pathname });
  }

  function go(i) {
    if (i < 0 || i >= clips.length || i === index) return;
    index = i;
    root.classList.add('is-swapping');
    clearTimeout(swapTimer);
    swapTimer = setTimeout(function () { mount(index); root.classList.remove('is-swapping'); }, 130);
  }

  function show(i, from) {
    if (open) return;
    open = true;
    opener = from || null;
    index = i;
    if (!root.parentNode) document.body.appendChild(root);
    document.documentElement.classList.add('ht-lock');
    root.classList.add('is-open');
    setInfo(window.matchMedia('(min-width: 1000px)').matches);
    mount(i); // inside the click, so the clip is allowed to start with sound
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add('is-in'); }); });
    close.focus({ preventScroll: true });
    // The phone's Back button closes the player instead of leaving the page.
    try { history.pushState({ highlightTheater: true }, ''); pushed = true; } catch (e) { pushed = false; }
  }

  function hide(fromHistory) {
    if (!open) return;
    open = false;
    clearTimeout(swapTimer);
    frame.innerHTML = ''; // stops playback
    root.classList.remove('is-in', 'is-open', 'is-swapping');
    document.documentElement.classList.remove('ht-lock');
    if (pushed && !fromHistory) { pushed = false; history.back(); } else pushed = false;
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }

  cards.forEach(function (card, i) {
    card.addEventListener('click', function () { show(i, card); });
  });
  fetch('/assets/data/clip-waves.json').then(function (r) { return r.json(); }).then(function (j) {
    waves = j;
    cards.forEach(function (card, i) {
      var w = waves[clips[i].mp4], about = card.querySelector('.video-about');
      if (!w || !w.w.length || !about) return;
      var strip = el('span', 'video-wave', bars(w.w) + '<span>' + clock(w.d) + '</span>');
      strip.setAttribute('aria-hidden', 'true');
      about.appendChild(strip);
    });
    if (open) { var s = frame.querySelector('.ht-shell'); if (s) s.redraw(); paintInfo(clips[index]); }
  }).catch(function () {});
  close.addEventListener('click', function () { hide(false); });
  // A click on the dark surround closes; clicks on the clip or the controls do not.
  root.addEventListener('click', function (e) { if (e.target === root || e.target === stage || e.target === top || e.target === bottom) hide(false); });
  window.addEventListener('popstate', function () { if (open) hide(true); });

  document.addEventListener('keydown', function (e) {
    if (!open || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') { hide(false); return; }
    if ((e.key === 'i' || e.key === 'I') && !e.metaKey && !e.ctrlKey && !e.altKey) { setInfo(!root.classList.contains('has-info')); return; }
    if (e.key === 'ArrowRight' && e.target.tagName !== 'VIDEO') go(index + 1);
    if (e.key === 'ArrowLeft' && e.target.tagName !== 'VIDEO') go(index - 1);
    if (e.key === 'Tab') { // keep focus inside the player
      var f = Array.prototype.filter.call(root.querySelectorAll('button, a[href], video, iframe'), function (n) { return !n.disabled && n.offsetParent !== null && getComputedStyle(n).visibility !== 'hidden'; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // Swipe sideways for the next or previous clip, down to close.
  var sx = 0, sy = 0, st = 0, tracking = false;
  root.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1 || panel.contains(e.target)) { tracking = false; return; }
    tracking = true; sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
  }, { passive: true });
  root.addEventListener('touchend', function (e) {
    if (!tracking) return;
    tracking = false;
    var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Date.now() - st > 700) return;
    // Leave the bottom strip of the clip alone: that is where the scrub bar lives.
    var r = frame.getBoundingClientRect();
    if (sx > r.left && sx < r.right && sy > r.bottom - 70 && sy < r.bottom) return;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.5) go(index + (dx < 0 ? 1 : -1));
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) hide(false);
  }, { passive: true });
})();
