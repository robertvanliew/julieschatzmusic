/* Julie's own player for the clips hosted on this site.
   - Replaces the browser's video bar, so there is no Download item to pick.
   - The scrub bar is the clip's real sound (assets/data/clip-waves.json).
   - Cinema view: full window, next and previous clip, slow motion, a link to
     the exact moment, and who to ask before using the clip.
   - Links such as /the-met-nyc/#clip-2-12 open clip 2 at 12 seconds.
   Right-click and long-press are blocked site-wide by media-protect.js.
   Without JavaScript the clips keep the browser's controls, minus Download. */
(function () {
  'use strict';
  var ICON = {
    play: '<path d="M8 5v14l11-7z"/>',
    pause: '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>',
    sound: '<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/>',
    muted: '<path d="M3 9v6h4l5 5V4L7 9H3zm18.3-.9-1.4-1.4-2.9 2.9-2.9-2.9-1.4 1.4 2.9 2.9-2.9 2.9 1.4 1.4 2.9-2.9 2.9 2.9 1.4-1.4-2.9-2.9z"/>',
    expand: '<path d="M4 4h7v2H7.4l4 4L10 11.4l-4-4V11H4V4zm16 16h-7v-2h3.6l-4-4 1.4-1.4 4 4V13h2v7z"/>',
    close: '<path d="M6.4 5 5 6.4l5.6 5.6L5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6z"/>',
    prev: '<path d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z"/>',
    next: '<path d="M8.6 5.4 10 4l8 8-8 8-1.4-1.4 6.6-6.6z"/>'
  };
  function svg(name) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[name] + '</svg>'; }
  function el(tag, cls, html) { var n = document.createElement(tag); n.className = cls; if (html) n.innerHTML = html; return n; }
  function button(cls, label, html) { var b = el('button', cls, html); b.type = 'button'; b.setAttribute('aria-label', label); return b; }
  function clock(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }

  var clips = [], waves = {}, muted = false, cinema = null, current = -1;

  function bars(list) {
    return '<svg viewBox="0 0 ' + list.length * 4 + ' 100" preserveAspectRatio="none" aria-hidden="true">' + list.map(function (h, i) {
      return '<rect x="' + (i * 4 + 0.75) + '" y="' + (100 - h) / 2 + '" width="2.5" height="' + h + '"/>';
    }).join('') + '</svg>';
  }

  function build(video, i) {
    var frame = el('div', 'clip-frame');
    if (video.style.margin) { frame.style.margin = video.style.margin; video.style.margin = '0'; }
    video.parentNode.insertBefore(frame, video);
    frame.appendChild(video);
    video.controls = false;
    video.removeAttribute('controls');
    video.setAttribute('disablepictureinpicture', '');
    video.setAttribute('disableremoteplayback', '');

    var name = video.getAttribute('aria-label') || document.title;
    var source = video.querySelector('source');
    var src = (source || video).getAttribute('src') || '';
    var fig = video.closest('figure'), cap = fig && fig.querySelector('figcaption'), text = '';
    if (cap) { var copy = cap.cloneNode(true); copy.querySelectorAll('a[href^="/videos/"]').forEach(function (a) { a.remove(); }); text = copy.textContent.trim(); }

    var play = button('clip-play', 'Play video: ' + name, svg('play'));
    var tools = el('div', 'clip-tools');
    var sound = button('clip-tool', 'Sound off', svg('sound'));
    var expand = button('clip-tool', 'Open cinema view', svg('expand'));
    tools.appendChild(sound); tools.appendChild(expand);
    var bar = el('div', 'clip-bar');
    var wave = el('div', 'clip-wave');
    wave.tabIndex = 0;
    wave.setAttribute('role', 'slider');
    wave.setAttribute('aria-label', 'Position in the video');
    wave.setAttribute('aria-valuemin', '0');
    var time = el('span', 'clip-time');
    bar.appendChild(wave); bar.appendChild(time);
    frame.appendChild(play); frame.appendChild(tools); frame.appendChild(bar);

    var c = { video: video, frame: frame, src: src, title: (video.dataset.title || (video.closest('.clip-main') && document.querySelector('h1').textContent) || text || name).trim().replace(/\.$/, ''), expand: expand, play: start, toggle: toggle, seek: seek, sound: setSound, wave: paintWave, wake: wake };
    var idle = 0, dragging = false, started = false, raf = 0;

    function length() { return video.duration || (waves[src] || {}).d || 0; }
    function paintWave() {
      var list = (waves[src] || {}).w;
      sound.hidden = !!list && !list.length; // a clip without sound gets a plain line
      if (!list || !list.length) { list = []; for (var k = 0; k < 56; k++) list.push(18); }
      wave.innerHTML = '<span class="clip-wave__all">' + bars(list) + '</span><span class="clip-wave__done">' + bars(list) + '</span>';
      paint();
    }
    function paint() {
      var d = length(), t = video.currentTime || 0, done = wave.querySelector('.clip-wave__done');
      if (done) done.style.clipPath = 'inset(0 ' + (100 - (d ? t / d * 100 : 0)) + '% 0 0)';
      time.textContent = started ? clock(t) : (d ? clock(d) : '');
      wave.setAttribute('aria-valuemax', Math.round(d));
      wave.setAttribute('aria-valuenow', Math.round(t));
      wave.setAttribute('aria-valuetext', clock(t) + ' of ' + clock(d));
    }
    function loop() { paint(); if (!video.paused) raf = requestAnimationFrame(loop); }
    function wake() {
      frame.classList.add('is-awake');
      clearTimeout(idle);
      idle = setTimeout(function () { if (!dragging) frame.classList.remove('is-awake'); }, 2200);
    }
    function setSound() {
      video.muted = muted;
      sound.innerHTML = svg(muted ? 'muted' : 'sound');
      sound.setAttribute('aria-label', muted ? 'Sound on' : 'Sound off');
    }
    function start() { var p = video.play(); if (p && p.catch) p.catch(function () { frame.classList.remove('is-playing'); }); }
    function toggle() { if (video.paused) start(); else video.pause(); wake(); }
    function seek(t) {
      started = true;
      function go() { video.currentTime = Math.min(Math.max(0, t), Math.max(0, length() - 0.1)); paint(); }
      if (video.readyState) go();
      else { video.addEventListener('loadedmetadata', go, { once: true }); video.preload = 'metadata'; video.load(); }
    }
    function seekTo(x) { var r = wave.getBoundingClientRect(); seek((x - r.left) / r.width * length()); }

    play.addEventListener('click', toggle);
    video.addEventListener('click', toggle);
    sound.addEventListener('click', function () { muted = !muted; clips.forEach(function (o) { o.sound(); }); wake(); });
    expand.addEventListener('click', function () { if (current < 0) openCinema(i, true); else closeCinema(); });
    frame.addEventListener('pointermove', wake);
    frame.addEventListener('focusin', wake);

    wave.addEventListener('pointerdown', function (e) { dragging = true; try { wave.setPointerCapture(e.pointerId); } catch (x) {} seekTo(e.clientX); wake(); });
    wave.addEventListener('pointermove', function (e) { if (dragging) seekTo(e.clientX); });
    ['pointerup', 'pointercancel'].forEach(function (n) { wave.addEventListener(n, function () { dragging = false; wake(); }); });
    wave.addEventListener('keydown', function (e) {
      var step = { ArrowLeft: -2, ArrowDown: -2, ArrowRight: 2, ArrowUp: 2 }[e.key];
      if (!step) return;
      e.preventDefault(); e.stopPropagation(); seek(video.currentTime + step); wake();
    });

    video.addEventListener('play', function () {
      if (!started && typeof gtag === 'function') gtag('event', 'video_play', { video_id: src, page: location.pathname });
      started = true;
      frame.classList.add('is-playing', 'is-started');
      play.innerHTML = svg('pause'); play.setAttribute('aria-label', 'Pause video');
      clips.forEach(function (o) { if (o !== c && !o.video.paused) o.video.pause(); });
      cancelAnimationFrame(raf); loop(); wake();
    });
    video.addEventListener('pause', function () {
      frame.classList.remove('is-playing');
      play.innerHTML = svg('play'); play.setAttribute('aria-label', 'Play video: ' + name);
      paint();
    });
    video.addEventListener('seeked', paint);
    video.addEventListener('loadedmetadata', paint);
    video.addEventListener('ended', function () {
      started = false;
      frame.classList.remove('is-started');
      video.load(); // back to the cover photo
      paint();
      if (current === i && i < clips.length - 1) go(i + 1, true);
    });
    setSound(); paintWave();
    return c;
  }

  // Cinema view: the clip itself moves into a full-window dialog and back.
  function makeCinema() {
    var d = el('dialog', 'clip-cinema');
    d.setAttribute('aria-label', 'Video, cinema view');
    d.innerHTML = '<img class="clip-cinema__glow" alt="" aria-hidden="true"><div class="clip-cinema__stage"></div>' +
      '<aside class="clip-cinema__side"><p class="clip-cinema__count"></p><h2></h2><p class="clip-cinema__credit"></p>' +
      '<div class="clip-cinema__row" role="group" aria-label="Speed"><span>Speed</span><button type="button" data-speed="1">Normal</button><button type="button" data-speed="0.75">Slower</button><button type="button" data-speed="0.5">Slow motion</button></div>' +
      '<div class="clip-cinema__row"><button type="button" class="clip-cinema__share">Copy link to this moment</button></div>' +
      '<p class="clip-cinema__rights"></p><a class="clip-cinema__ask">Ask to use this video</a></aside>';
    var q = function (s) { return d.querySelector(s); };
    var x = button('clip-cinema__close', 'Close cinema view', svg('close'));
    var a = button('clip-cinema__nav', 'Previous clip', svg('prev')), b = button('clip-cinema__nav', 'Next clip', svg('next'));
    var nav = el('div', 'clip-cinema__navs'); nav.appendChild(a); nav.appendChild(b);
    q('.clip-cinema__side').insertBefore(nav, q('.clip-cinema__side').firstChild);
    d.appendChild(x);
    document.body.appendChild(d);
    cinema = { box: d, stage: q('.clip-cinema__stage'), glow: q('.clip-cinema__glow'), count: q('.clip-cinema__count'), title: q('h2'), credit: q('.clip-cinema__credit'), rights: q('.clip-cinema__rights'), ask: q('.clip-cinema__ask'), share: q('.clip-cinema__share'), speeds: d.querySelectorAll('[data-speed]'), prev: a, next: b, nav: nav, speed: 1, hold: null };
    x.addEventListener('click', closeCinema);
    a.addEventListener('click', function () { go(current - 1, true); });
    b.addEventListener('click', function () { go(current + 1, true); });
    d.addEventListener('cancel', function (e) { e.preventDefault(); closeCinema(); });
    d.addEventListener('click', function (e) { if (e.target === d || e.target === cinema.stage) closeCinema(); });
    cinema.speeds.forEach(function (s) { s.addEventListener('click', function () { setSpeed(+s.dataset.speed); }); });
    cinema.share.addEventListener('click', function () {
      var t = Math.floor(clips[current].video.currentTime);
      var link = location.origin + location.pathname + '#clip-' + (current + 1) + (t ? '-' + t : '');
      function say(m) { cinema.share.textContent = m; setTimeout(function () { cinema.share.textContent = 'Copy link to this moment'; }, 2400); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(function () { say('Link copied, starts at ' + clock(t)); }, function () { say('Could not copy the link'); });
      else say('Could not copy the link');
    });
    d.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowRight') go(current + 1, true);
      else if (e.key === 'ArrowLeft') go(current - 1, true);
      else if (e.key === ' ' && !/^(BUTTON|A)$/.test(e.target.tagName)) { e.preventDefault(); clips[current].toggle(); }
    });
    var sx = 0, sy = 0, on = false;
    cinema.stage.addEventListener('touchstart', function (e) { on = e.touches.length === 1 && !e.target.closest('.clip-bar'); sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    cinema.stage.addEventListener('touchend', function (e) {
      if (!on) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.5) go(current + (dx < 0 ? 1 : -1), true);
    }, { passive: true });
  }
  function setSpeed(v) {
    cinema.speed = v;
    if (current >= 0) clips[current].video.playbackRate = v;
    cinema.speeds.forEach(function (s) { s.setAttribute('aria-pressed', String(+s.dataset.speed === v)); });
  }
  function putBack() {
    var c = clips[current];
    c.video.pause();
    c.video.playbackRate = 1;
    cinema.hold.parentNode.replaceChild(c.frame, cinema.hold);
    c.expand.innerHTML = svg('expand'); c.expand.setAttribute('aria-label', 'Open cinema view');
    current = -1;
    return c;
  }
  function mount(i, play) {
    var c = clips[i], v = c.video, keep = play && (!v.paused || v.currentTime === 0);
    cinema.hold = el('div', 'clip-hold');
    cinema.hold.style.height = c.frame.offsetHeight + 'px';
    cinema.hold.style.margin = c.frame.style.margin;
    c.frame.parentNode.replaceChild(cinema.hold, c.frame);
    cinema.stage.appendChild(c.frame);
    current = i;
    c.expand.innerHTML = svg('close'); c.expand.setAttribute('aria-label', 'Close cinema view');
    cinema.glow.src = v.poster;
    cinema.count.textContent = clips.length > 1 ? 'Clip ' + (i + 1) + ' of ' + clips.length : '';
    cinema.nav.hidden = clips.length < 2;
    cinema.prev.disabled = i === 0; cinema.next.disabled = i === clips.length - 1;
    cinema.title.textContent = c.title;
    // DJ DX filmed the clips from The Met; see /photo-licensing/#the-met.
    var dx = c.src.indexOf('/assets/met/') === 0;
    cinema.credit.textContent = 'Video: ' + (dx ? 'DJ DX' : 'Julie Schatz');
    cinema.rights.textContent = 'This video is protected by copyright. Please ask before you download, repost or edit it.';
    cinema.ask.href = '/photo-licensing/#' + (dx ? 'the-met' : 'request');
    setSpeed(cinema.speed);
    if (keep) c.play();
    c.wake();
  }
  function go(i, play) { if (i < 0 || i >= clips.length || i === current) return; putBack(); mount(i, play); }
  function openCinema(i, play) {
    if (!cinema) makeCinema();
    document.documentElement.classList.add('clip-lock');
    cinema.box.showModal();
    mount(i, play);
  }
  function closeCinema() {
    if (current < 0) return;
    var c = putBack();
    cinema.box.close();
    document.documentElement.classList.remove('clip-lock');
    c.expand.focus({ preventScroll: true });
  }

  document.querySelectorAll('main video[controls]').forEach(function (v, i) { clips.push(build(v, i)); });
  if (!clips.length) return;
  fetch('/assets/data/clip-waves.json').then(function (r) { return r.json(); }).then(function (j) { waves = j; clips.forEach(function (c) { c.wave(); }); }).catch(function () {});

  function fromLink() {
    var m = /^#clip-(\d+)(?:-(\d+))?$/.exec(location.hash), i = m ? m[1] - 1 : -1;
    if (!clips[i]) return;
    if (current >= 0) go(i, false); else openCinema(i, false);
    if (m[2]) clips[i].seek(+m[2]);
  }
  fromLink();
  window.addEventListener('hashchange', fromLink);
})();
