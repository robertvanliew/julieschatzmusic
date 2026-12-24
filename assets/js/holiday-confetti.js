/* Holiday greeting: paper confetti falls once per visit around a small
   "Happy holidays" card. Each piece is a bent slip of paper that tumbles, slides
   on the air and catches the light; some come to rest on the card and along the
   bottom of the screen, and drop away when the visitor scrolls. Nothing blocks
   the page. Visitors who ask for less motion get the card without the confetti.

   Last day: January 10, 2027 (visitor's own clock). The same date is in
   global-inquire-cta.js, which stops loading this file after it.
   Add ?holiday to any address to see it again. */
(function () {
  'use strict';
  var END = new Date(2027, 0, 11), again = /[?&]holiday\b/.test(location.search);
  if (window.__jsmHoliday || new Date() >= END) return;
  window.__jsmHoliday = true;
  try {
    if (!again && sessionStorage.getItem('jsm-holiday')) return;
  } catch (e) {}

  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // [paper front, paper back, is it foil?]
  var PAPER = [
    [[226, 190, 104], [176, 138, 62], 1], [[240, 214, 150], [190, 156, 84], 1],
    [[142, 68, 214], [98, 40, 160], 0], [[180, 108, 242], [128, 66, 190], 1],
    [[240, 146, 214], [196, 98, 168], 0], [[250, 244, 232], [214, 204, 188], 0],
    [[206, 210, 222], [150, 154, 170], 1]
  ];
  var canvas, ctx, W, H, D, bits = [], raf = 0, last = 0, wind = 0, card, cardBox = null, leaveTimer = 0;
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function size() {
    D = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * D; canvas.height = H * D;
    measure();
  }
  function measure() { cardBox = card && card.classList.contains('is-in') ? card.getBoundingClientRect() : null; }

  function piece(streamer) {
    var z = rnd(0.6, 1.35), c = PAPER[Math.floor(Math.random() * PAPER.length)];
    return {
      z: z, front: c[0], back: c[1], foil: c[2], streamer: streamer,
      w: (streamer ? rnd(5, 7) : rnd(6, 10)) * z, h: (streamer ? rnd(70, 130) : rnd(9, 17)) * z,
      x: rnd(-40, W + 40), y: rnd(-H * 1.05, -20), vx: rnd(-30, 30), vy: rnd(60, 160),
      a: rnd(0, 6.28), wa: rnd(3, 8) * (Math.random() < 0.5 ? -1 : 1),   // tumble
      r: rnd(0, 6.28), wr: rnd(-1.6, 1.6),                               // turn on the page
      fall: rnd(120, 190) * (0.6 + z * 0.45), glide: rnd(50, 130), curl: rnd(0.1, 0.45),
      sway: rnd(0, 6.28), rest: 0, floor: H - rnd(1, 9), lands: Math.random() < 0.5, seat: Math.random() < 0.6, alpha: 1
    };
  }

  function step(p, dt) {
    if (p.rest) {
      p.rest -= dt;
      if (p.onCard && !cardBox) { p.rest = 0; p.onCard = false; p.seat = false; p.vy = 20; return true; }
      if (p.rest <= 0) { p.rest = 0.0001; p.alpha -= dt * 1.6; }
      return p.alpha > 0;
    }
    // Edge-on paper drops fast; flat paper brakes and slides sideways.
    var flat = Math.abs(Math.cos(p.a)), was = p.y;
    p.vy += (p.fall * (1.45 - 0.8 * flat) - p.vy) * Math.min(1, dt * 3.2);
    p.sway += dt * 1.3;
    p.vx += (wind * p.z + Math.sin(2 * p.a) * p.glide + Math.sin(p.sway) * 22 - p.vx) * Math.min(1, dt * 2.6);
    p.a += p.wa * dt * (0.55 + 0.75 * (1 - flat));
    p.r += p.wr * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (!p.streamer && cardBox && p.seat && was <= cardBox.top && p.y > cardBox.top && p.x > cardBox.left + 10 && p.x < cardBox.right - 10) {
      p.y = cardBox.top - rnd(0, 3); settle(p, 60); p.onCard = true;
    } else if (!p.streamer && p.lands && p.y >= p.floor) { p.y = p.floor; settle(p, rnd(3, 6.5)); }
    return p.y < H + p.h + 20;
  }
  function settle(p, secs) { p.rest = secs; p.a = rnd(1.0, 1.25) * (Math.random() < 0.5 ? 1 : -1); p.r = rnd(-0.35, 0.35) + (Math.random() < 0.5 ? 1.57 : 0); p.flatOut = true; }

  function tone(p, face, lit) {
    var c = face >= 0 ? p.front : p.back, k = 0.5 + 0.55 * lit, s = p.foil ? Math.pow(Math.max(0, lit), 14) * 150 : 0;
    return 'rgb(' + c.map(function (v) { return Math.min(255, Math.round(v * k + s)); }).join(',') + ')';
  }
  function draw(p) {
    ctx.globalAlpha = Math.max(0, p.alpha);
    if (p.streamer) return ribbon(p);
    var cos = Math.cos(p.a), sin = Math.sin(p.a), lit = Math.abs(Math.cos(p.a - 0.5));
    var w = p.w / 2, h = p.h / 2 * cos, bow = p.curl * p.h * sin * 0.5;
    if (Math.abs(h) < 0.6) h = h < 0 ? -0.6 : 0.6;
    if (p.rest) {
      // Resting: lies flat, seen from the side, whatever way it is turned.
      ctx.setTransform(D, 0, 0, D * 0.42, p.x * D, p.y * D); ctx.rotate(p.r);
      h = p.h / 2; bow = p.curl * p.h * 0.18;
    } else { ctx.setTransform(D, 0, 0, D, p.x * D, p.y * D); ctx.rotate(p.r); }
    ctx.fillStyle = tone(p, cos, lit);
    ctx.beginPath();
    ctx.moveTo(-w, -h); ctx.quadraticCurveTo(0, -h + bow, w, -h);
    ctx.lineTo(w, h); ctx.quadraticCurveTo(0, h + bow, -w, h);
    ctx.closePath(); ctx.fill();
  }
  // A curled ribbon: short slats whose width and light follow the twist.
  function ribbon(p) {
    ctx.setTransform(D, 0, 0, D, p.x * D, p.y * D); ctx.rotate(Math.sin(p.r) * 0.6);
    var n = 26, seg = p.h / n, amp = 7 * p.z, k = 0.62;
    for (var i = 0; i < n; i++) {
      var t = p.a * 0.6 + i * k, u = t + k, x1 = Math.sin(t) * amp, x2 = Math.sin(u) * amp, c = Math.cos(t + k / 2);
      var y1 = i * seg - p.h / 2, half = p.w / 2;
      ctx.fillStyle = tone(p, c, Math.abs(Math.cos(t - 0.4)));
      ctx.beginPath(); ctx.moveTo(x1, y1 - half); ctx.lineTo(x2, y1 + seg - half); ctx.lineTo(x2, y1 + seg + half + 0.5); ctx.lineTo(x1, y1 + half + 0.5); ctx.closePath(); ctx.fill();
    }
  }

  function frame(now) {
    var dt = Math.min(0.04, (now - last) / 1000 || 0.016); last = now;
    wind = Math.sin(now / 2300) * 26 + Math.sin(now / 870) * 10;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    bits = bits.filter(function (p) { return step(p, dt); });
    bits.forEach(draw);
    if (bits.length) raf = requestAnimationFrame(frame);
    else { raf = 0; canvas.remove(); canvas = null; }
  }
  function drop() {
    if (calm) return;
    if (!canvas) {
      canvas = document.createElement('canvas'); canvas.className = 'hc-fall'; canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas); ctx = canvas.getContext('2d');
      if (!ctx) { canvas.remove(); canvas = null; return; }
      size();
    }
    var n = Math.round(Math.min(300, Math.max(120, W * H / 4400))), s = Math.round(n / 16);
    if (bits.length > 420) return;
    for (var i = 0; i < n; i++) bits.push(piece(false));
    for (i = 0; i < s; i++) bits.push(piece(true));
    bits.sort(function (a, b) { return a.z - b.z; });
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  function leave() {
    clearTimeout(leaveTimer);
    if (!card) return;
    var c = card; card = null; cardBox = null;
    c.classList.remove('is-in');
    setTimeout(function () { c.remove(); }, 500);
  }
  function stay(ms) { clearTimeout(leaveTimer); leaveTimer = setTimeout(leave, ms); }

  function start() {
    try { sessionStorage.setItem('jsm-holiday', '1'); } catch (e) {}
    var css = document.createElement('style');
    css.textContent =
      '.hc-fall { position:fixed; inset:0; width:100%; height:100%; z-index:9995; pointer-events:none; }' +
      '.hc-card { position:fixed; z-index:9994; top:104px; left:50%; box-sizing:border-box; width:min(430px, calc(100% - 40px)); padding:26px 28px 18px; text-align:center; background:#1d0f33; border:1px solid rgba(212,184,114,0.55); border-radius:4px; box-shadow:0 24px 60px rgba(0,0,0,0.5); color:#f4efe6; opacity:0; transform:translate(-50%,-28px); transition:opacity 420ms ease, transform 620ms cubic-bezier(.2,.9,.25,1); }' +
      '.hc-card.is-in { opacity:1; transform:translate(-50%,0); }' +
      '.hc-card p { margin:0; }' +
      '.hc-card .hc-big { font:400 40px/1.15 "Playfair Display", Georgia, serif; color:#fff; }' +
      '.hc-card .hc-small { margin-top:8px; text-wrap:balance; font:400 17px/1.5 Inter, system-ui, sans-serif; color:#e6dff0; }' +
      '.hc-card button { min-height:44px; border:0; background:none; font:500 16px/1 Inter, system-ui, sans-serif; color:#f4efe6; cursor:pointer; }' +
      '.hc-card .hc-more { margin-top:8px; padding:0 12px; text-decoration:underline; text-decoration-color:#d4b872; text-underline-offset:5px; }' +
      '.hc-card .hc-more:hover { color:#ee8fd6; }' +
      '.hc-card .hc-close { position:absolute; top:4px; right:4px; width:44px; padding:0; }' +
      '.hc-card .hc-close svg { display:block; margin:auto; width:16px; height:16px; stroke:currentColor; stroke-width:1.75; }' +
      '.hc-card button:focus-visible { outline:2px solid #d4b872; outline-offset:-2px; }' +
      '@media (max-width:600px) { .hc-card { top:76px; padding:22px 20px 12px; } .hc-card .hc-big { font-size:33px; } .hc-card .hc-small { font-size:16px; } }' +
      '@media (prefers-reduced-motion:reduce) { .hc-card { transition:opacity 200ms ease; transform:translate(-50%,0); } }' +
      '@media print { .hc-card, .hc-fall { display:none; } }';
    document.head.appendChild(css);

    card = document.createElement('aside'); card.className = 'hc-card'; card.setAttribute('aria-label', 'Holiday greeting');
    card.innerHTML = '<div role="status"></div>' + (calm ? '' : '<button type="button" class="hc-more">More confetti</button>') +
      '<button type="button" class="hc-close" aria-label="Close the holiday greeting"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14"/></svg></button>';
    document.body.appendChild(card);
    var me = card;
    requestAnimationFrame(function () {
      me.firstChild.innerHTML = '<p class="hc-big">Happy holidays</p><p class="hc-small">and a happy New Year, from Julie Schatz</p>';
      requestAnimationFrame(function () { me.classList.add('is-in'); setTimeout(measure, 640); });
    });
    var more = card.querySelector('.hc-more');
    if (more) more.addEventListener('click', function () { drop(); stay(10000); });
    card.querySelector('.hc-close').addEventListener('click', leave);
    card.addEventListener('pointerenter', function () { clearTimeout(leaveTimer); });
    card.addEventListener('pointerleave', function () { if (card) stay(4000); });
    card.addEventListener('focusin', function () { clearTimeout(leaveTimer); });
    card.addEventListener('focusout', function () { if (card) stay(4000); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') leave(); });
    window.addEventListener('resize', function () { if (canvas) size(); });
    window.addEventListener('scroll', function () {
      bits.forEach(function (p) { if (p.rest && !p.onCard) { p.rest = 0; p.lands = false; p.vy = 40; } });
    }, { passive: true });

    drop();
    stay(10000);
  }
  // After the page itself has finished, and only while someone is looking at it.
  function ready() {
    setTimeout(function () {
      if (document.visibilityState === 'visible') return start();
      document.addEventListener('visibilitychange', function seen() {
        if (document.visibilityState !== 'visible') return;
        document.removeEventListener('visibilitychange', seen); start();
      });
    }, 900);
  }
  if (document.readyState === 'complete') ready(); else window.addEventListener('load', ready);
})();
