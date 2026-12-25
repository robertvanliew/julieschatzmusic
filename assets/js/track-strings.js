/* Latest Tracks on the homepage: a player drawn as four violin strings.
   The strings are simulated (a small wave equation each), so a plucked string
   sends a ripple down its length. While a song plays, each string is driven by
   its own band of the real recording, at the point where the bow is; the bow
   is the playhead, and dragging it moves through the song.
   Sound: Apple's 30-second previews, streamed from Apple beside the store
   links. Nothing is downloaded until someone presses play. Without scripts the
   section is a plain list of songs with their links. */
(function () {
  'use strict';
  var root = document.getElementById('trackPlayer');
  var list = document.getElementById('trackList');
  if (!root || !list) return;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var $ = function (s, el) { return (el || root).querySelector(s); };

  var songs = Array.prototype.map.call(list.querySelectorAll('.track'), function (li) {
    var img = li.querySelector('img');
    return {
      li: li, btn: li.querySelector('.track-pick'), id: li.getAttribute('data-apple-id'),
      src: li.getAttribute('data-preview'), name: li.querySelector('.track-title').textContent.trim(),
      by: li.querySelector('.track-by').textContent.trim(), tag: li.querySelector('.track-tag').textContent.trim(),
      total: li.getAttribute('data-length'), cover: li.getAttribute('data-cover'), alt: img.alt,
      links: li.querySelector('.track-links')
    };
  });

  var audio = new Audio();
  audio.preload = 'none';
  audio.crossOrigin = 'anonymous';
  var now = 0, wants = false, retried = false, ctx = null, tap = null, bins = null;

  /* ---- strings ---- */
  var N = 140, WEIGHT = [3.2, 2.5, 1.9, 1.3], BANDS = [[45, 170], [170, 520], [520, 2000], [2000, 8000]];
  function Strings(canvas) {
    var g = canvas.getContext('2d'), w = 0, h = 0, raf = 0, seen = false, self = this;
    var s = BANDS.map(function () { return { y: new Float32Array(N), p: new Float32Array(N), e: 0 }; });
    this.level = null;                       // returns 4 numbers 0..1 while sound is on
    this.at = 0;                             // bow position 0..1
    function size() {
      var r = canvas.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
      g.setTransform(d, 0, 0, d, 0, 0); draw();
    }
    this.lane = function (y) { return h * (0.17 + 0.22 * y); };
    this.pluck = function (x, i, force) {
      var c = Math.max(3, Math.min(N - 4, Math.round(x * (N - 1)))), k, d;
      for (k = 1; k < N - 1; k++) {
        d = Math.max(0, 1 - Math.abs(k - c) / 12) * force;
        s[i].y[k] += d; s[i].p[k] += d;
      }
      wake();
    };
    function step(t) {
      var lv = self.level && self.level(), busy = !!lv, b = Math.max(3, Math.min(N - 4, Math.round(self.at * (N - 1))));
      for (var i = 0; i < 4; i++) {
        var q = s[i], k, sub, peak = 0;
        if (lv) q.e += (lv[i] - q.e) * 0.35; else q.e *= 0.8;
        for (sub = 0; sub < 3; sub++) {
          if (lv) q.y[b] += Math.sin(t * (0.021 + i * 0.012) + sub) * q.e * 5.5;
          var n = new Float32Array(N);
          for (k = 1; k < N - 1; k++) n[k] = (2 * q.y[k] - q.p[k] + 0.42 * (q.y[k - 1] + q.y[k + 1] - 2 * q.y[k])) * 0.9955;
          for (k = 1; k < N - 1; k++) q.p[k] = q.y[k] * 0.9975;
          q.y = n;
        }
        for (k = 1; k < N - 1; k++) peak = Math.max(peak, Math.abs(q.y[k]));
        if (peak > 0.12) busy = true;
      }
      return busy;
    }
    function draw() {
      if (!w) return;
      g.clearRect(0, 0, w, h);
      var bx = Math.max(1, Math.min(w - 1, self.at * w)), room = h * 0.1;
      for (var pass = 0; pass < 2; pass++) {
        g.save(); g.beginPath();
        if (pass) g.rect(0, 0, bx, h); else g.rect(bx, 0, w - bx, h);
        g.clip();
        for (var i = 0; i < 4; i++) {
          var y0 = self.lane(i);
          g.beginPath();
          for (var k = 0; k < N; k++) {
            var y = y0 + room * Math.tanh(s[i].y[k] / room);
            if (k) g.lineTo(k / (N - 1) * w, y); else g.moveTo(0, y);
          }
          g.lineWidth = WEIGHT[i];
          g.strokeStyle = pass ? '#d4b872' : 'rgba(244,239,230,0.42)';
          g.stroke();
        }
        g.restore();
      }
      if (self.at > 0) {                     // the bow
        g.strokeStyle = '#ffffff'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(bx, 2); g.lineTo(bx, h - 2); g.stroke();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(bx, h - 7, 6, 0, 7); g.fill();
      }
    }
    function frame(t) {
      raf = 0;
      if (calm.matches) { draw(); if (self.level && self.level() && seen) wake(); return; }
      var busy = step(t); draw();
      if (busy && seen) wake();
    }
    function wake() { if (!raf) raf = requestAnimationFrame(frame); }
    this.wake = wake; this.size = size;
    new ResizeObserver(size).observe(canvas);
    new IntersectionObserver(function (e) { seen = e[0].isIntersecting; if (seen) wake(); }).observe(canvas);
  }

  function levels() {
    if (audio.paused || audio.readyState < 2) return null;
    if (!tap) { var t = audio.currentTime * 8; return [0.4, 0.35, 0.3, 0.25].map(function (v, i) { return v * (0.6 + 0.4 * Math.sin(t + i)); }); }
    tap.getByteFrequencyData(bins);
    var hz = ctx.sampleRate / tap.fftSize;
    return BANDS.map(function (b, i) {
      var a = Math.max(1, Math.round(b[0] / hz)), z = Math.max(a + 1, Math.round(b[1] / hz)), sum = 0;
      for (var k = a; k < z; k++) sum += bins[k];
      return Math.pow(sum / (z - a) / 255, 1.6) * (1 + i * 0.25);
    });
  }

  var strings = new Strings($('.ts-canvas'));
  strings.level = levels;
  var range = $('.ts-range'), playBtn = $('.ts-play'), clock = $('.ts-now'), note = $('.ts-note');
  var getUp = document.querySelector('[data-gu-play]');
  if (window.matchMedia('(hover: none)').matches) note.textContent = 'You hear 30 seconds of each song. Drag the bow along the strings to move through it.';
  var NOTE = note.textContent;

  function mm(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function span() { return isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 30; }
  function place() {
    var on = !!audio.currentSrc && audio.dataset.id === songs[now].id;
    var t = on ? audio.currentTime : 0;
    strings.at = t / span();
    range.value = Math.round(strings.at * 1000);
    range.setAttribute('aria-valuetext', mm(t) + ' of ' + mm(span()));
    clock.textContent = mm(t) + ' / ' + mm(span());
    strings.wake();
  }
  function state() {
    var on = !audio.paused && !audio.ended, name = songs[now].name;
    root.classList.toggle('is-playing', on);
    root.classList.toggle('is-loading', wants && !on);
    playBtn.setAttribute('aria-label', (on ? 'Pause ' : 'Play a preview of ') + name);
    songs.forEach(function (s, i) {
      s.li.classList.toggle('is-current', i === now);
      s.li.classList.toggle('is-playing', i === now && on);
      s.btn.setAttribute('aria-pressed', String(i === now && on));
    });
    if (getUp) {
      var mine = on && songs[now].li.hasAttribute('data-get-up');
      getUp.classList.toggle('is-playing', mine);
      getUp.querySelector('span').textContent = mine ? 'Pause' : 'Play a preview';
    }
    strings.wake();
  }

  function show(i) {
    now = i;
    var s = songs[i], art = $('.ts-cover');
    art.src = s.cover; art.alt = s.alt;
    $('.ts-disc-label').src = s.cover;
    $('.ts-title').textContent = s.name;
    $('.ts-by').textContent = s.by;
    $('.ts-tag').textContent = s.tag + ', ' + s.total;
    var links = $('.ts-links');
    links.innerHTML = s.links.innerHTML;
    note.textContent = NOTE;
    if (!calm.matches && root.animate) $('.ts-sleeve').animate([{ transform: 'translateX(-28px) rotate(-3deg)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.16,1,.3,1)' });
    // keep the chosen sleeve in view on the phone's swipe row, without moving the page
    var li = s.li, l = li.offsetLeft - list.offsetLeft;
    if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: l - 20, behavior: calm.matches ? 'auto' : 'smooth' });
    place(); state();
  }

  function wire() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      var from = ctx.createMediaElementSource(audio);
      tap = ctx.createAnalyser(); tap.fftSize = 2048; tap.smoothingTimeConstant = 0.7;
      bins = new Uint8Array(tap.frequencyBinCount);
      from.connect(tap); tap.connect(ctx.destination);
    } catch (e) { tap = null; }
  }
  function start() {
    var s = songs[now];
    wants = true; wire();
    if (audio.dataset.id !== s.id) { audio.dataset.id = s.id; retried = false; audio.src = s.src; }
    document.querySelectorAll('video, audio').forEach(function (m) { if (!m.muted && !m.paused) m.pause(); });
    var p = audio.play();
    if (p) p.catch(function (e) { if (e.name === 'NotAllowedError') { wants = false; state(); } });
    state();
    if ('mediaSession' in navigator && window.MediaMetadata) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: s.name, artist: s.by, artwork: [{ src: s.cover, sizes: '640x640', type: 'image/webp' }] });
    }
  }
  function stop() { wants = false; audio.pause(); state(); }
  function pick(i) {
    if (i === now && !audio.paused) { stop(); return; }
    if (i !== now) { audio.pause(); show(i); }
    start();
  }

  audio.addEventListener('playing', function () { state(); strings.pluck(strings.at || 0.03, 1, 9); });
  audio.addEventListener('pause', state);
  audio.addEventListener('timeupdate', place);
  audio.addEventListener('durationchange', place);
  audio.addEventListener('ended', function () {
    audio.currentTime = 0;
    if (now < songs.length - 1) { show(now + 1); start(); } else { wants = false; place(); state(); }
  });
  audio.addEventListener('error', function () {
    var s = songs[now];
    if (!audio.dataset.id) return;
    if (retried) { failed(); return; }
    retried = true;                          // Apple moves preview files now and then: ask for the new address
    fetch('https://itunes.apple.com/lookup?id=' + s.id).then(function (r) { return r.json(); }).then(function (d) {
      var u = d.results && d.results[0] && d.results[0].previewUrl;
      if (!u || songs[now] !== s) throw 0;
      s.src = audio.src = u;
      if (wants) return audio.play();
    }).catch(function () { if (songs[now] === s) failed(); });
  });
  function failed() {
    wants = false; audio.dataset.id = ''; audio.pause(); state();
    note.textContent = 'This preview would not load. The full song is on Spotify and Apple Music.';
  }
  // Another player on the page starts: this one gives way.
  document.addEventListener('play', function (e) { if (e.target !== audio && !e.target.muted && !audio.paused) stop(); }, true);

  playBtn.addEventListener('click', function () { if (audio.paused) start(); else stop(); });
  $('.ts-prev').addEventListener('click', function () { step(-1); });
  $('.ts-next').addEventListener('click', function () { step(1); });
  function step(d) { var on = !audio.paused; audio.pause(); wants = false; show((now + d + songs.length) % songs.length); if (on) start(); }
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('previoustrack', function () { step(-1); });
      navigator.mediaSession.setActionHandler('nexttrack', function () { step(1); });
    } catch (e) {}
  }
  songs.forEach(function (s, i) { s.btn.addEventListener('click', function () { pick(i); }); });
  if (getUp) {
    getUp.hidden = false;
    getUp.addEventListener('click', function () {
      songs.forEach(function (s, i) { if (s.li.hasAttribute('data-get-up')) pick(i); });
    });
  }

  range.addEventListener('input', function () {
    var x = range.value / 1000;
    if (audio.dataset.id === songs[now].id && audio.readyState > 0) audio.currentTime = x * span();
    else { range.value = 0; start(); }
    place();
  });
  var last = null;
  range.addEventListener('pointermove', function (e) {
    var r = range.getBoundingClientRect(), y = e.clientY - r.top, x = (e.clientX - r.left) / r.width;
    if (last !== null) for (var i = 0; i < 4; i++) {
      var l = strings.lane(i);
      if ((last - l) * (y - l) < 0) strings.pluck(x, i, (y > last ? 1 : -1) * 15);
    }
    last = y;
  });
  range.addEventListener('pointerleave', function () { last = null; });

  root.parentNode.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-buy]');
    if (a && typeof gtag === 'function') gtag('event', 'buy_click', { song: a.getAttribute('aria-label'), page: location.pathname });
  });

  root.hidden = false;
  list.classList.add('is-crate');
  show(0);
})();
