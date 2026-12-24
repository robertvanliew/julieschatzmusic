/* A position bar under every row that swipes sideways (video highlights,
   reviews, songs, clip rows): shows how much more there is and which item you
   are on, and can be dragged or tapped. It appears only while the row really
   scrolls, so wide screens never see it. Loaded by global-inquire-cta.js. */
(function () {
  'use strict';
  if (window.__jsmSwipeBar) return;
  window.__jsmSwipeBar = true;
  var ROWS = [['.carousel-viewport', '.video-card', 'videos'], ['#testimonialsTrack', '.testimonial-card', 'reviews'], ['#trackList', '.track', 'songs'], ['.clip-grid', ':scope > *', 'videos']];

  var css = document.createElement('style');
  css.textContent =
    '.swipe-bar { display:flex; align-items:center; gap:16px; margin:6px 0 20px; font:400 15px/1 Inter, system-ui, sans-serif; color:rgba(244,239,230,0.78); }' +
    '.swipe-bar[hidden] { display:none; }' +
    '.swipe-bar__track { position:relative; flex:1; height:44px; cursor:pointer; touch-action:none; -webkit-tap-highlight-color:transparent; }' +
    '.swipe-bar__track::before { content:""; position:absolute; left:0; right:0; top:20px; height:4px; border-radius:4px; background:rgba(244,239,230,0.2); }' +
    '.swipe-bar__thumb { position:absolute; left:0; top:19px; height:6px; border-radius:6px; background:#b465f2; transition:background-color 200ms ease; }' +
    '.swipe-bar__track:hover .swipe-bar__thumb, .swipe-bar__track:active .swipe-bar__thumb { background:#ee8fd6; }' +
    '.swipe-bar__track:focus-visible { outline:2px solid #d4b872; outline-offset:2px; }' +
    '.swipe-bar__count { flex:none; min-width:58px; text-align:right; font-variant-numeric:tabular-nums; }' +
    '.has-swipe-bar { margin-bottom:0 !important; }';
  document.head.appendChild(css);

  function add(row, pick, what, n) {
    var items = row.querySelectorAll(pick);
    if (items.length < 2) return;
    if (!row.id) row.id = 'swipeRow' + n;
    var bar = document.createElement('div'); bar.className = 'swipe-bar'; bar.hidden = true;
    bar.innerHTML = '<div class="swipe-bar__track" role="scrollbar" tabindex="0" aria-orientation="horizontal" aria-valuemin="1"><span class="swipe-bar__thumb"></span></div><span class="swipe-bar__count" aria-hidden="true"></span>';
    row.parentNode.insertBefore(bar, row.nextSibling);
    var track = bar.firstChild, thumb = track.firstChild, count = bar.lastChild, raf = 0, grab = null;
    track.setAttribute('aria-controls', row.id);
    track.setAttribute('aria-label', 'Scroll the ' + what);
    track.setAttribute('aria-valuemax', items.length);

    function room() { return row.scrollWidth - row.clientWidth; }
    function step() { return items[1].getBoundingClientRect().left - items[0].getBoundingClientRect().left; }
    function paint() {
      raf = 0;
      var max = room(), on = max > 8 && /auto|scroll/.test(getComputedStyle(row).overflowX);
      bar.hidden = !on;
      row.classList.toggle('has-swipe-bar', on);
      if (!on) return;
      var w = track.clientWidth, size = Math.max(36, w * row.clientWidth / row.scrollWidth), f = Math.min(1, Math.max(0, row.scrollLeft / max));
      thumb.style.width = size + 'px';
      thumb.style.transform = 'translateX(' + f * (w - size) + 'px)';
      var at = max - row.scrollLeft < 4 ? items.length : Math.min(items.length, Math.round(row.scrollLeft / step()) + 1);
      count.textContent = at + ' of ' + items.length;
      track.setAttribute('aria-valuenow', at);
      track.setAttribute('aria-valuetext', at + ' of ' + items.length);
    }
    function soon() { if (!raf) raf = requestAnimationFrame(paint); }
    row.addEventListener('scroll', soon, { passive: true });
    new ResizeObserver(soon).observe(row);

    track.addEventListener('pointerdown', function (e) {
      var r = track.getBoundingClientRect(), t = thumb.getBoundingClientRect(), x = e.clientX;
      grab = x >= t.left - 12 && x <= t.right + 12 ? x - t.left : t.width / 2; // on the thumb: hold it there; elsewhere: jump
      row.style.scrollSnapType = 'none';
      try { track.setPointerCapture(e.pointerId); } catch (err) {}
      move(x, r, t.width);
    });
    function move(x, r, size) { row.scrollLeft = Math.min(1, Math.max(0, (x - grab - r.left) / (r.width - size))) * room(); }
    track.addEventListener('pointermove', function (e) { if (grab !== null) move(e.clientX, track.getBoundingClientRect(), thumb.offsetWidth); });
    function drop() { if (grab === null) return; grab = null; row.style.scrollSnapType = ''; }
    track.addEventListener('pointerup', drop);
    track.addEventListener('pointercancel', drop);
    track.addEventListener('keydown', function (e) {
      var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      row.scrollBy({ left: d * step(), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
    paint();
  }
  function init() { var n = 0; ROWS.forEach(function (r) { document.querySelectorAll(r[0]).forEach(function (row) { add(row, r[1], r[2], ++n); }); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
