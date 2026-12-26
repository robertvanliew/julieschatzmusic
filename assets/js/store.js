/* Julie's store: previews, the bag and the checkout window. Payment runs in Stripe's
   own form inside the page; card details never touch this site. Server: api/store.js. */
(function () {
  'use strict';
  var songs = JSON.parse(document.getElementById('stSongs').textContent);
  var bagBar = document.getElementById('stBag'), pay = document.getElementById('stPay');
  var status = pay.querySelector('.st-status'), box = document.getElementById('stForm');
  var bag = [], form = null, turn = 0;
  function usd(c) { return '$' + (c % 100 ? (c / 100).toFixed(2) : c / 100); }
  function sum(ids) { return ids.reduce(function (n, id) { return n + songs[id].price; }, 0); }
  function report(name, extra) { if (typeof gtag === 'function') gtag('event', name, extra); }
  function items(ids) { return { currency: 'USD', value: sum(ids) / 100, items: ids.map(function (id) { return { item_id: id, item_name: songs[id].title, price: songs[id].price / 100 }; }) }; }

  function post(body) {
    return fetch('/api/store/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, code: r.status, j: j }; }); });
  }

  // Previews, one at a time. The scrub bar is the preview's real sound, like the video players
  // (scripts/build-store-waves.js). Pack previews also name the sample being played.
  var waves = JSON.parse(document.getElementById('stWaves').textContent), audio = new Audio(), on = null; audio.preload = 'none';
  function clock(t) { t = Math.floor(t); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
  function bars(list) {
    return '<svg viewBox="0 0 ' + list.length * 4 + ' 100" preserveAspectRatio="none" aria-hidden="true">' + list.map(function (h, i) {
      return '<rect x="' + (i * 4 + 0.75) + '" y="' + (100 - h) / 2 + '" width="2.5" height="' + h + '"/>';
    }).join('') + '</svg>';
  }
  function meta(b) { var n = b.parentNode; while (n && !n.querySelector('.st-meta')) n = n.parentNode; return n.querySelector('.st-meta'); }
  function label(b, playing) { b.classList.toggle('is-on', playing); b.setAttribute('aria-label', (playing ? 'Pause the' : 'Play a') + ' preview of ' + b.dataset.name); }
  function still() { // back to the plain cover
    if (!on) return;
    label(on.b, false); on.bar.remove(); on.b.parentNode.classList.remove('is-live'); if (on.meta) on.meta.textContent = on.was; on = null;
  }
  function progress() {
    if (!on) return;
    var d = audio.duration || on.f.d, t = Math.min(audio.currentTime || 0, d);
    on.done.style.clipPath = 'inset(0 ' + (100 - t / d * 100) + '% 0 0)';
    on.time.textContent = clock(t) + ' / ' + clock(d);
    on.track.setAttribute('aria-valuenow', Math.round(t)); on.track.setAttribute('aria-valuetext', clock(t) + ' of ' + clock(d));
    if (on.f.heard) { var now = on.f.heard[Math.min(on.f.heard.length - 1, Math.floor(t / d * on.f.heard.length))]; if (on.meta.textContent !== now) on.meta.textContent = now; }
  }
  function tick() { progress(); if (on && !audio.paused) requestAnimationFrame(tick); }
  function seek(t) { audio.currentTime = Math.max(0, Math.min(t, (audio.duration || on.f.d) - 0.05)); progress(); }
  function open(b) {
    still();
    var f = waves[b.dataset.song], bar = document.createElement('div'), drag = false;
    bar.className = 'st-wavebar';
    bar.innerHTML = '<div class="st-track" role="slider" tabindex="0" aria-valuemin="0"><span class="st-wave">' + bars(f.w) + '</span><span class="st-wave st-wave--done">' + bars(f.w) + '</span></div><span class="st-time"></span>';
    b.parentNode.appendChild(bar); b.parentNode.classList.add('is-live');
    var track = bar.firstChild, m = f.heard ? meta(b) : null;
    on = { b: b, f: f, bar: bar, track: track, done: track.lastChild, time: bar.lastChild, meta: m, was: m && m.textContent };
    track.setAttribute('aria-label', 'Position in the preview of ' + b.dataset.name); track.setAttribute('aria-valuemax', Math.round(f.d));
    function to(x) { var r = track.getBoundingClientRect(); seek((x - r.left) / r.width * (audio.duration || f.d)); }
    track.addEventListener('pointerdown', function (e) { drag = true; try { track.setPointerCapture(e.pointerId); } catch (x) {} to(e.clientX); });
    track.addEventListener('pointermove', function (e) { if (drag) to(e.clientX); });
    ['pointerup', 'pointercancel'].forEach(function (n) { track.addEventListener(n, function () { drag = false; }); });
    track.addEventListener('keydown', function (e) {
      var step = { ArrowRight: 2, ArrowUp: 2, ArrowLeft: -2, ArrowDown: -2 }[e.key];
      if (step) { e.preventDefault(); seek(audio.currentTime + step); }
      else if (e.key === 'Home') { e.preventDefault(); seek(0); }
      else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); b.click(); }
    });
    audio.src = b.dataset.preview; progress();
    report('preview_play', { item_name: b.dataset.name });
  }
  document.querySelectorAll('.st-play').forEach(function (b) {
    b.addEventListener('click', function () {
      if (on && on.b === b && !audio.paused) { audio.pause(); return; }
      if (!on || on.b !== b) open(b);
      label(b, true);
      audio.play().catch(function (e) { if (e.name !== 'AbortError' && on && on.b === b) still(); });
    });
  });
  audio.addEventListener('play', tick);
  audio.addEventListener('pause', function () { if (on) label(on.b, false); });
  audio.addEventListener('seeked', progress);
  audio.addEventListener('ended', still);

  // Bag, remembered on this device
  try { bag = JSON.parse(localStorage.getItem('jsm-bag') || '[]').filter(function (id) { return Object.prototype.hasOwnProperty.call(songs, id); }); } catch (e) { bag = []; }
  function holder(id) { return bag.filter(function (b) { return b !== id && (songs[b].has || []).indexOf(id) > -1; })[0]; }
  function add(id) {
    if (songs[id].has) bag = bag.filter(function (b) { return songs[id].has.indexOf(b) < 0; }); // the bundle has them already
    if (bag.indexOf(id) < 0) bag.push(id);
  }
  // The bundle that would cost less than, or barely more than, the packs already chosen
  function better() {
    var best = null;
    Object.keys(songs).forEach(function (b) {
      if (!songs[b].has || bag.indexOf(b) > -1) return;
      var mine = bag.filter(function (id) { return songs[b].has.indexOf(id) > -1; }), save = sum(mine) - songs[b].price;
      if (mine.length > 1 && save > -1500 && (!best || save > best.save)) best = { id: b, save: save };
    });
    return best;
  }
  var offer = null;
  function paint() {
    try { localStorage.setItem('jsm-bag', JSON.stringify(bag)); } catch (e) {}
    document.querySelectorAll('[data-bag]').forEach(function (b) {
      var is = bag.indexOf(b.dataset.bag) > -1, inside = holder(b.dataset.bag);
      b.disabled = !!inside;
      b.setAttribute('aria-pressed', String(is)); b.textContent = inside ? 'In your bundle' : is ? 'In your bag' : 'Add to bag';
    });
    offer = better();
    var save = bagBar.querySelector('.st-save');
    save.hidden = !offer;
    if (offer) save.textContent = 'Get ' + songs[offer.id].title.replace('All', 'all').replace(' sample', '') + (offer.save > 0 ? ' for ' + usd(offer.save) + ' less' : offer.save === 0 ? ' for the same price' : ' for ' + usd(-offer.save) + ' more');
    bagBar.hidden = !bag.length;
    document.body.style.paddingBottom = bag.length ? bagBar.offsetHeight + 'px' : '';
    dispatchEvent(new Event('resize')); // the floating Back button moves above the bar
    bagBar.querySelector('p').textContent = bag.length ? bag.length + (bag.length === 1 ? ' item, ' : ' items, ') + usd(sum(bag)) : '';
  }
  document.querySelectorAll('[data-bag]').forEach(function (b) {
    b.addEventListener('click', function () {
      var id = b.dataset.bag, i = bag.indexOf(id);
      if (i > -1) bag.splice(i, 1); else { add(id); report('add_to_cart', items([id])); }
      paint();
    });
  });
  bagBar.querySelector('.st-save').addEventListener('click', function () { if (offer) { report('bundle_upgrade', items([offer.id])); add(offer.id); paint(); } });
  bagBar.querySelector('.st-clear').addEventListener('click', function () { bag = []; paint(); });
  bagBar.querySelector('.st-btn--main').addEventListener('click', function () { choose(bag.slice()); });
  document.querySelectorAll('[data-buy]').forEach(function (b) { b.addEventListener('click', function () { choose([b.dataset.buy]); }); });

  function stripeJs() {
    if (window.Stripe) return Promise.resolve();
    return new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = 'https://js.stripe.com/endive/stripe.js'; s.onload = ok; s.onerror = function () { s.remove(); no(new Error('stripe')); };
      document.head.appendChild(s);
    });
  }
  // Not showModal(): that would trap Stripe's bank-check window, which it adds to the page itself.
  var back = null, scrim = document.createElement('div');
  scrim.className = 'st-scrim'; scrim.hidden = true; scrim.addEventListener('click', function () { pay.close(); });
  document.body.append(scrim, pay);
  function behind(on) {
    scrim.hidden = !on; document.querySelector('.page').inert = on; document.documentElement.style.overflow = on ? 'hidden' : '';
  }
  function clean() { if (form) { form.destroy(); form = null; } box.textContent = ''; }
  function problem(text, ids) {
    status.textContent = text + ' ';
    if (ids.length === 1) { var a = document.createElement('a'), o = songs[ids[0]].other; a.href = o[1]; a.target = '_blank'; a.rel = 'noopener'; a.textContent = o[0]; status.appendChild(a); }
  }

  // Step one: the listed price, or more. Two waves, the sign of Aquarius. The ivory one is the
  // price; the gold one is what the buyer adds.
  var give = document.getElementById('stGive'), sumBox = give.elements.sum, tide = give.elements.tide, change = pay.querySelector('.st-change');
  var STEPS = window.JSMArt.STEPS, atStep = window.JSMArt.at, MOST = 50000, chosen = [], more = 0, quick = give.querySelector('.st-quick'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  function amounts() { // the price and three round amounts above it, one tap each
    var base = sum(chosen); quick.textContent = '';
    [base].concat([500, 1000, 2000, 3000, 4000, 5000, 7500, 10000, 15000, 20000, 30000, 40000, 50000].filter(function (c) { return c > base * 1.15; }).slice(0, 3)).forEach(function (c) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = usd(c); b.dataset.sum = c; b.addEventListener('click', function () { setMore(c - base); }); quick.appendChild(b);
    });
  }
  function setMore(cents, typing) {
    more = Math.max(0, Math.min(MOST, cents));
    var base = sum(chosen), total = usd(base + more);
    if (!typing) sumBox.value = total.slice(1);
    sumBox.style.width = Math.max(1, sumBox.value.length) * 0.52 + 0.1 + 'em';
    tide.value = atStep(more); tide.setAttribute('aria-valuetext', more ? usd(more) + ' more, ' + total + ' in total' : 'Listed price, ' + total);
    give.querySelector('.st-give__say').textContent = more ? usd(base) + ' price, plus ' + usd(more) + ' from you' : 'This is the listed price';
    give.querySelector('.st-give__go').textContent = 'Continue with ' + total;
    give.classList.toggle('has-more', more > 0);
    [].forEach.call(quick.children, function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.sum) === base + more)); });
    order(); water.wake();
  }
  function order() {
    var list = pay.querySelector('ul'); list.textContent = '';
    function row(img, title, cents) { var li = document.createElement('li'), name = document.createElement('span'), cost = document.createElement('span'); name.textContent = title; cost.textContent = usd(cents); li.append(img, name, cost); list.appendChild(li); }
    chosen.forEach(function (id) { var img = new Image(56, 56); img.src = songs[id].cover; img.alt = ''; row(img, songs[id].title, songs[id].price); });
    if (more) { var mark = document.createElement('i'); mark.className = 'st-pay__mark'; mark.innerHTML = '<svg viewBox="0 0 56 56" aria-hidden="true"><path d="M8 24q5-9 10 0t10 0 10 0 10 0M8 36q5-9 10 0t10 0 10 0 10 0"/></svg>'; row(mark, 'Extra from you', more); }
    pay.querySelector('.st-total').innerHTML = '<span>Total</span><span>' + usd(sum(chosen) + more) + '</span>';
  }
  // What the buyer hears: the song's preview, softly, and once they add something, held strings on the
  // notes the song is playing at that moment (assets/beats/pulse.json, made by scripts/build-store-pulse.js).
  var sound = (function () {
    var btn = give.querySelector('.st-give__sound'), song = new Audio(), pulse = null, data = null, src = '', ctx = null, out, tone, voices = [], held = '', much = 0, fade = 0, asked = false, off = false;
    song.loop = true; song.preload = 'auto';
    try { off = localStorage.getItem('jsm-give-sound') === 'off'; } catch (e) {}
    function show() { var p = !song.paused; btn.hidden = !src; btn.classList.toggle('is-on', p); btn.lastChild.textContent = p ? 'Sound on' : 'Play the song'; btn.setAttribute('aria-pressed', String(p)); }
    function strings() {
      if (ctx || !(window.AudioContext || window.webkitAudioContext)) return;
      ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0; tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 700; tone.Q.value = 0.4;
      var echo = ctx.createDelay(1), back = ctx.createGain(), wet = ctx.createGain(); echo.delayTime.value = 0.31; back.gain.value = 0.42; wet.gain.value = 0.5; // a little room around them
      tone.connect(out); out.connect(ctx.destination); out.connect(echo); echo.connect(back); back.connect(echo); echo.connect(wet); wet.connect(ctx.destination);
    }
    function voice(note, i) {
      var g = ctx.createGain(), now = ctx.currentTime, osc = [-6, 5].map(function (cents, k) { var o = ctx.createOscillator(); o.type = k ? 'triangle' : 'sawtooth'; o.frequency.value = 440 * Math.pow(2, (note - 69) / 12); o.detune.value = cents + (data.c || 0); o.connect(g); o.start(); return o; });
      var bow = ctx.createOscillator(), depth = ctx.createGain(); bow.frequency.value = 4.6 + i * 0.35; depth.gain.setValueAtTime(0, now); depth.gain.linearRampToValueAtTime(7, now + 1.2); bow.connect(depth); osc.forEach(function (o) { depth.connect(o.detune); }); bow.start();
      g.gain.setValueAtTime(0, now); g.connect(tone); osc.push(bow);
      return { g: g, osc: osc, note: note };
    }
    function hush(v, s) { v.g.gain.cancelScheduledValues(ctx.currentTime); v.g.gain.setTargetAtTime(0, ctx.currentTime, s / 4); v.osc.forEach(function (o) { o.stop(ctx.currentTime + s * 1.5); }); }
    function chord() { // follow the song, one voice at a time as the amount grows
      if (!ctx || !data || song.paused) return;
      var part = data.n[Math.min(data.n.length - 1, Math.floor(song.currentTime / 2))], now = ctx.currentTime;
      var count = much > 0 ? Math.min(3, 1 + Math.floor(much * 4)) : 0, want = part.slice(0, count); if (much > 0.7) want.push(part[0] + 12);
      if (want.join() !== held) {
        held = want.join();
        voices = voices.filter(function (v) { if (want.indexOf(v.note) > -1) return true; hush(v, 0.7); return false; });
        want.forEach(function (n, i) { if (!voices.some(function (v) { return v.note === n; })) { var v = voice(n, i); v.g.gain.setTargetAtTime(n > 79 ? 0.12 : 0.3, now, 0.22); voices.push(v); } });
      }
      out.gain.setTargetAtTime(much > 0 ? 0.05 + much * 0.08 : 0, now, 0.2); tone.frequency.setTargetAtTime(650 + much * 2300, now, 0.25);
    }
    function play() {
      if (!src) return; clearInterval(fade); strings(); if (ctx && ctx.state === 'suspended') ctx.resume();
      if (song.src !== src) song.src = src;
      song.volume = 0.55; song.play().then(function () { if (give.hidden || !pay.open) stop(); show(); }, show); show();
    }
    function quiet() { voices.forEach(function (v) { hush(v, 0.3); }); voices = []; held = ''; if (ctx) out.gain.setTargetAtTime(0, ctx.currentTime, 0.08); }
    function stop() { quiet(); clearInterval(fade); fade = setInterval(function () { var v = song.volume - 0.08; if (v <= 0 || song.volume === 1) { clearInterval(fade); song.pause(); return; } song.volume = v; }, 40); }
    song.addEventListener('pause', function () { quiet(); show(); }); song.addEventListener('playing', show);
    btn.addEventListener('click', function () { off = !song.paused; try { localStorage.setItem('jsm-give-sound', off ? 'off' : 'on'); } catch (e) {} if (off) { clearInterval(fade); song.pause(); } else play(); });
    // Opened from a link, a browser stays silent until the first touch or key
    ['pointerup', 'keydown'].forEach(function (n) { give.addEventListener(n, function (e) { if (asked || off || btn.contains(e.target) || !song.paused) return; if (e.target.closest('textarea, summary, .st-give__go')) return; asked = true; play(); }); });
    return {
      use: function (id) {
        var ids = [id].concat(songs[id].has || []).filter(function (i) { return document.querySelector('.st-play[data-song="' + i + '"]'); }), b = ids.length && document.querySelector('.st-play[data-song="' + ids[0] + '"]');
        src = b ? new URL(b.dataset.preview, location.href).href : ''; data = null; much = 0; asked = false; quiet(); show();
        if (!pulse) pulse = fetch('/assets/beats/pulse.json').then(function (r) { return r.json(); }).catch(function () { pulse = null; return {}; });
        pulse.then(function (p) { data = p[ids[0]] || null; });
        if (src && !off) play();
      },
      amount: function (v) { much = v; chord(); },
      stop: stop,
      // how loud each part of the sound is, `ago` seconds back, or null when nothing is playing
      hear: function (band, ago) { if (!data || song.paused) return null; var p = (song.currentTime - ago) * 20; if (p < 0) return 0; var i = Math.floor(p), s = data[band], a = parseInt(s[i % s.length], 36), b = parseInt(s[(i + 1) % s.length], 36); return (a + (b - a) * (p - i)) / 35; }
    };
  })();

  // The print, drawn beside the amount while it is being chosen. store-art.js makes it.
  var Art = window.JSMArt, print = (function () {
    var spots = [].slice.call(pay.querySelectorAll('.st-print')), code = '', cover = null, bars56 = [], last = '';
    return {
      use: function (id) {
        code = Art.seed(); cover = null; last = ''; bars56 = (waves[id] || { w: [] }).w; var mine = code, img = new Image();
        spots.forEach(function (c) { c.classList.remove('is-ready'); });
        img.onload = function () { if (mine !== code) return; cover = img; last = ''; spots.forEach(function (c) { c.art = null; }); water.wake(); spots.forEach(function (c) { c.classList.add('is-ready'); }); };
        img.src = songs[id].cover;
      },
      code: function () { return code; },
      draw: function (step, t, beat) {
        if (!cover) return; var much = Art.level(step), key = much > 0 && much < 1 && !calm.matches ? t : much; if (key === last) return; last = key;
        spots.forEach(function (c) { var s = c.clientWidth, px = Math.round(s * Math.min(2, devicePixelRatio || 1)); if (!s) return; // hidden at this screen size
          if (c.width !== px) c.width = c.height = px; if (!c.art || c.art.px !== px) c.art = Art.engrave(cover, code, px); Art.paint(c.getContext('2d'), c.art, 0, 0, px, much, bars56, t, beat); });
      },
      redo: function () { last = ''; }
    };
  })();

  // The wave is the song: its low, middle and high sound run outward from the handle as it plays.
  var water = (function () {
    var c = give.querySelector('canvas.st-tide__wave'), g = c.getContext('2d'), raf = 0, now = 0, t0 = 0, shape = [], swell = 0;
    function draw(ms) {
      raf = 0; if (!pay.open || give.hidden) return;
      var W = c.clientWidth, H = c.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), still = calm.matches, t = still ? 0 : (ms - t0) / 1000;
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); print.redo(); }
      var goal = Number(tide.value) / 16; now = still || Math.abs(goal - now) < 0.0005 ? goal : now + (goal - now) * 0.14;
      sound.amount(now > 0.002 ? now : 0);
      var pad = tide.offsetLeft + 22, hx = pad + now * (W - pad * 2), rise = now > 0 ? H * (0.07 + 0.27 * Math.pow(now, 0.7)) * Math.min(1, now * 16) : 0, live = !still && sound.hear('m', 0) !== null;
      swell += ((live ? 1 : 0) - swell) * 0.08;
      function rest(x) { if (!shape.length) return 0.5; var p = Math.max(0, Math.min(1, x / W)) * (shape.length - 1), i = Math.floor(p), f = p - i; f = f * f * (3 - 2 * f); return shape[i] * (1 - f) + shape[Math.min(i + 1, shape.length - 1)] * f; }
      var L = [], M = [], T = [], N = Math.ceil(W / 6) + 1; // sound at each point, further from the handle is a little earlier
      for (var i = 0; i < N; i++) { var ago = Math.abs(i * 6 - hx) / W * 1.5, r = rest(i * 6); L.push(r * 0.4 * (1 - swell) + swell * (live ? sound.hear('l', ago) : 0)); M.push(r * 0.5 * (1 - swell) + swell * (live ? sound.hear('m', ago) : 0)); T.push(swell * (live ? sound.hear('h', ago) : 0)); }
      [L, M, T].forEach(function (a) { for (var pass = 0; pass < 3; pass++) for (var j = 1, was = a[0]; j < N - 1; j++) { var me = a[j]; a[j] = (was + me * 2 + a[j + 1]) / 4; was = me; } }); // no kinks
      function mix(a, x) { var p = x / 6, i = Math.floor(p); return a[i] + ((a[Math.min(N - 1, i + 1)] || 0) - a[i]) * (p - i); }
      function low(x, k) { // k from -1 to 1 across the bundle of strings
        var y = H * 0.62 + H * 0.05 * Math.sin(x * 0.011 - t * 0.7) + H * (0.03 + 0.12 * mix(L, x)) * Math.sin(x * 0.019 - t * 1.6 + k * 0.5) + H * 0.055 * mix(M, x) * Math.sin(x * 0.052 - t * 3.1 + k * 1.3);
        return y + k * H * (0.035 + 0.1 * mix(M, x)) + H * 0.03 * mix(T, x) * Math.sin(x * 0.16 + k * 9 - t * 8);
      }
      function high(x, k) { var q = Math.min(1, x / Math.max(80, hx * 0.6)); return low(x, k * 0.8) - rise * q * q * (3 - 2 * q); }
      function line(f, k, from, to) { g.beginPath(); for (var x = from; x < to; x += 3) g.lineTo(x, f(x, k)); g.lineTo(to, f(to, k)); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
      for (var d = -5; d <= 5; d++) { line(low, d / 5, 0, W); g.strokeStyle = d ? 'rgba(168,128,226,' + (0.62 - Math.abs(d) * 0.085) + ')' : '#f4efe6'; g.lineWidth = d ? 1 : 2.5; g.stroke(); }
      if (rise > 1) {
        var fill = g.createLinearGradient(0, H * 0.6 - rise, 0, H * 0.72); fill.addColorStop(0, 'rgba(212,184,114,0.36)'); fill.addColorStop(1, 'rgba(212,184,114,0)');
        line(high, 0, 0, hx); for (var x = hx; x > 0; x -= 3) g.lineTo(x, low(x, 0)); g.closePath(); g.fillStyle = fill; g.fill();
        var n = Math.min(5, 1 + Math.floor(now * 7)); // more gold strings the more they give
        for (d = -n; d <= n; d++) { line(high, d / 5, 0, hx); g.strokeStyle = d ? 'rgba(233,208,142,' + (0.75 - Math.abs(d) * 0.11) + ')' : '#e9d08e'; g.lineWidth = d ? 1.1 : 3; g.stroke(); }
      }
      var hy = high(hx, 0), R = 21;
      g.beginPath(); g.arc(hx, hy, R, 0, 7); g.fillStyle = '#d4b872'; g.fill(); g.strokeStyle = '#1d0f33'; g.lineWidth = 2.5;
      var o = now > 0.01 ? 0 : 3.5; if (now > 0.99) o = -3.5; // one arrow at either end, two between
      hx -= o; g.beginPath(); if (now > 0.01) { g.moveTo(hx - 5, hy - 6); g.lineTo(hx - 11, hy); g.lineTo(hx - 5, hy + 6); } if (now < 0.99) { g.moveTo(hx + 5, hy - 6); g.lineTo(hx + 11, hy); g.lineTo(hx + 5, hy + 6); } g.stroke();
      print.draw(now * 16, t, live ? sound.hear('l', 0) : 0);
      if (!still) raf = requestAnimationFrame(draw);
    }
    function wake() { if (!raf) raf = requestAnimationFrame(draw); }
    addEventListener('resize', wake);
    return { wake: wake, use: function (id) { var ids = [id].concat(songs[id].has || []), f = ids.map(function (i) { return waves[i]; }).filter(Boolean)[0], w = f ? f.w : [], n = 28; now = swell = 0; t0 = performance.now(); shape = []; for (var i = 0; w.length && i < n; i++) { var part = w.slice(Math.floor(i * w.length / n), Math.max(Math.floor(i * w.length / n) + 1, Math.floor((i + 1) * w.length / n))); shape.push(part.reduce(function (a, b) { return a + b; }, 0) / part.length / 100); } } };
  })();
  function choose(ids) {
    if (!ids.length) return;
    turn++; audio.pause(); still(); clean(); chosen = ids; status.textContent = '';
    give.querySelector('.st-give__lead').textContent = (ids.length === 1 ? songs[ids[0]].title + (songs[ids[0]].has ? ' come to ' : ' is ') : 'Your bag comes to ') + usd(sum(ids)) + '. Pay that, or more if you would like to.';
    water.use(ids[0]); print.use(ids[0]); step(true); amounts(); setMore(0);
    if (!pay.open) { back = document.activeElement; pay.show(); behind(true); }
    pay.scrollTop = 0; give.querySelector('h3').focus({ preventScroll: true }); water.wake(); sound.use(ids[0]);
    stripeJs().catch(function () {}); // ready by the time they continue
  }
  function step(first) { give.hidden = !first; change.hidden = first; pay.classList.toggle('is-giving', first); }
  tide.addEventListener('input', function () { setMore(STEPS[Math.round(Number(tide.value))] * 100); });
  tide.addEventListener('keydown', function (e) {
    var i = Math.round(atStep(more)), to = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, Home: 0, End: 16, PageUp: i + 3, PageDown: i - 3 }[e.key];
    if (to !== undefined) { e.preventDefault(); setMore(STEPS[Math.max(0, Math.min(16, to))] * 100); }
  });
  var letter = give.elements.note, left = give.querySelector('.st-card__left');
  letter.addEventListener('input', function () { var n = 240 - letter.value.length; left.textContent = n < 60 ? n + ' left' : ''; });
  function typed() { var v = sumBox.value.replace(/[$,\s]/g, ''); return /^\d+(\.\d{0,2})?$/.test(v) ? Math.round(Number(v) * 100) : NaN; }
  sumBox.addEventListener('input', function () { var c = typed(); setMore(c >= sum(chosen) ? c - sum(chosen) : 0, true); });
  function settle() { // an amount below the price, or above the most we take, goes back to the nearest one allowed
    var c = typed(), base = sum(chosen), ok = c >= base && c - base <= MOST;
    setMore(c >= base ? c - base : 0);
    if (!ok) give.querySelector('.st-give__say').textContent = c > base ? 'The most you can add is ' + usd(MOST) : 'The price starts at ' + usd(base);
    return ok;
  }
  sumBox.addEventListener('change', settle);
  sumBox.addEventListener('focus', function () { sumBox.select(); });
  give.addEventListener('submit', function (e) { e.preventDefault(); if (settle()) checkout(chosen, more, give.elements.note.value.trim()); });
  change.addEventListener('click', function () { turn++; clean(); status.textContent = ''; step(true); print.redo(); water.wake(); give.querySelector('h3').focus(); });

  function checkout(ids, extra, note) {
    var mine = ++turn;
    clean(); sound.stop(); step(false);
    status.textContent = 'Opening secure checkout.';
    pay.scrollTop = 0; change.focus({ preventScroll: true });
    var sale = items(ids); sale.value += extra / 100; report('begin_checkout', sale);
    post({ items: ids, more: extra, note: note || undefined, art: print.code() })
      .then(function (r) {
        if (mine !== turn) return;
        if (r.code === 503) return problem('The store opens soon.', ids);
        if (!r.ok) return problem(r.j.error || 'Checkout did not open. Please try again.', ids);
        return stripeJs().then(function () { return window.Stripe(r.j.key).createEmbeddedCheckoutPage({ fetchClientSecret: function () { return Promise.resolve(r.j.clientSecret); } }); }).then(function (f) {
          if (mine !== turn) { f.destroy(); return; }
          form = f; status.textContent = ''; f.mount('#stForm');
        });
      })
      .catch(function () { if (mine === turn) problem('Checkout did not open. Check your connection and try again.', ids); });
  }
  pay.addEventListener('close', function () { turn++; clean(); sound.stop(); behind(false); if (back) back.focus(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pay.open) pay.close(); });
  pay.querySelector('.st-close').addEventListener('click', function () { pay.close(); });

  // The free pack, sent by email
  var free = document.getElementById('stFree'), say = free.querySelector('.st-free__say'), busy = false;
  free.addEventListener('submit', function (e) {
    e.preventDefault(); if (busy) return;
    var mail = free.elements.email;
    if (!mail.value.trim() || !mail.checkValidity()) { say.textContent = 'Please check your email address.'; mail.setAttribute('aria-invalid', 'true'); mail.focus(); return; }
    mail.removeAttribute('aria-invalid'); busy = true; say.textContent = 'Sending.';
    post({ free: mail.value.trim(), news: free.elements.news.checked, website: free.elements.website.value }).then(function (r) {
      if (r.ok) { say.textContent = 'Sent. Look for an email from Julie in the next few minutes, and check your spam folder too.'; report('free_sampler', {}); free.classList.add('is-sent'); return; }
      say.textContent = r.code === 503 ? 'The store opens soon.' : r.j.error || 'That did not work. Please try again.';
    }).catch(function () { say.textContent = 'That did not work. Check your connection and try again.'; }).then(function () { busy = false; });
  });

  paint();
  // A "Buy now" button elsewhere on the site links here with ?buy=get-up
  var want = new URLSearchParams(location.search).get('buy');
  if (want && Object.prototype.hasOwnProperty.call(songs, want)) { history.replaceState(null, '', location.pathname); choose([want]); }
})();
