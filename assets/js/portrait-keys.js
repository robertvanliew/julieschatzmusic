/* About Julie: two portraits in one frame. The frame is cut into upright slats,
   like piano keys; each slat turns to show the other portrait. Run a pointer
   across and the keys turn under it; when it leaves, the picture settles on
   whichever portrait has more keys showing. The two buttons do the same in one
   wave. Without scripts both portraits simply sit side by side. */
(function () {
  'use strict';
  var box = document.querySelector('.bio-photos');
  if (!box) return;
  var figs = Array.prototype.slice.call(box.querySelectorAll('.pv-figure'));
  if (figs.length !== 2) return;
  var KEYS = 9, now = 0, turned = [], slats = [], timer = 0, played = false;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  var frame = document.createElement('div'); frame.className = 'pk-frame';
  box.insertBefore(frame, figs[0]);
  figs.forEach(function (f) { frame.appendChild(f); });
  var wall = document.createElement('div'); wall.className = 'pk-wall'; wall.setAttribute('aria-hidden', 'true');
  for (var i = 0; i < KEYS; i++) {
    var k = document.createElement('span'); k.className = 'pk-key'; k.style.setProperty('--i', i);
    figs.forEach(function (f, n) {
      var face = document.createElement('span'); face.className = 'pk-face' + (n ? ' pk-face--back' : '');
      var src = f.querySelector('img'), im = document.createElement('img');
      im.alt = ''; im.decoding = 'async'; im.loading = 'lazy';
      im.sizes = '(max-width: 1024px) 92vw, 680px';
      im.srcset = src.getAttribute('srcset'); im.src = src.getAttribute('src');
      face.appendChild(im); k.appendChild(face);
    });
    wall.appendChild(k); slats.push(k); turned.push(0);
  }
  frame.appendChild(wall);

  var bar = document.createElement('div'); bar.className = 'pk-bar';
  bar.innerHTML = '<p class="pk-caption" aria-live="polite"></p><div class="pk-switch" role="group" aria-label="Choose a portrait"><button type="button">Piano</button><button type="button">Violin</button></div>';
  box.appendChild(bar);
  var cap = bar.querySelector('.pk-caption'), btns = bar.querySelectorAll('button');
  box.classList.add('is-keys');

  function key(i, side) { turned[i] = side; slats[i].classList.toggle('is-turned', !!side); }
  function label() {
    figs.forEach(function (f, n) { f.classList.toggle('is-off', n !== now); btns[n].setAttribute('aria-pressed', String(n === now)); });
    var to = figs[now].querySelector('figcaption a');
    cap.textContent = to ? '' : figs[now].getAttribute('data-pv-title');
    if (to) { to = to.cloneNode(true); cap.appendChild(to); }
  }
  function settle(side, from) {
    clearTimeout(timer);
    now = side;
    slats.forEach(function (s, i) {
      s.style.transitionDelay = calm.matches ? '0ms' : Math.abs(i - (from || 0)) * 55 + 'ms';
      key(i, side);
    });
    label();
  }
  var lastKey = -1, startX = 0, moved = false;
  function at(e) { var r = frame.getBoundingClientRect(); return Math.max(0, Math.min(KEYS - 1, Math.floor((e.clientX - r.left) / r.width * KEYS))); }
  function touch(e) {
    var k = at(e), a, b;
    if (k === lastKey) return;
    a = lastKey < 0 ? k : lastKey + (k > lastKey ? 1 : -1); b = k;
    for (var i = a; ; i += b >= a ? 1 : -1) { slats[i].style.transitionDelay = '0ms'; key(i, turned[i] ? 0 : 1); if (i === b) break; }
    lastKey = k; played = true;
  }
  function leave() {
    if (lastKey < 0) return;
    var from = lastKey; lastKey = -1;
    clearTimeout(timer);
    timer = setTimeout(function () { settle(turned.reduce(function (n, v) { return n + v; }, 0) > KEYS / 2 ? 1 : 0, from); }, 450);
  }
  frame.addEventListener('pointerdown', function (e) { startX = e.clientX; moved = false; });
  frame.addEventListener('pointermove', function (e) {
    if (calm.matches) return;
    if (e.pointerType !== 'mouse') { if (Math.abs(e.clientX - startX) < 8 && !moved) return; moved = true; }
    clearTimeout(timer); touch(e);
  });
  frame.addEventListener('pointerleave', leave);
  frame.addEventListener('pointercancel', leave);
  // A swipe is not a tap; a click opens the portrait that is mostly showing.
  frame.addEventListener('click', function (e) {
    if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; return; }
    if (!e.isTrusted || e.detail === 0) return;
    var want = turned.reduce(function (n, v) { return n + v; }, 0) > KEYS / 2 ? 1 : 0;
    if (want !== now) { e.preventDefault(); e.stopPropagation(); settle(want, at(e)); figs[want].querySelector('.pv-open').click(); }
  }, true);
  btns.forEach(function (b, n) { b.addEventListener('click', function () { played = true; settle(n, n ? 0 : KEYS - 1); }); });

  label();
  // Shown once, so people see that the picture turns.
  new IntersectionObserver(function (en, io) {
    if (!en[0].isIntersecting) return;
    io.disconnect();
    if (!calm.matches) setTimeout(function () { if (!played) settle(1, 0); }, 1600);
  }, { threshold: 0.6 }).observe(frame);
})();
