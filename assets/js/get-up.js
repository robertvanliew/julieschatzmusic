/* Get Up release card: countdown to midnight Eastern on December 18, 2026,
   then "Out now" with listening links. Motion cover art plays only while the
   card is on screen, and never for reduced-motion or data-saver visitors. */
(function () {
  var RELEASE = new Date('2026-12-18T00:00:00-05:00').getTime();
  var SPOTIFY = 'https://open.spotify.com/track/3d1moyG0txc7SYLNy1PnJq';
  var APPLE = 'https://music.apple.com/us/album/get-up/6836767201?i=6836767202';
  var APPLE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23.994 6.124a9.23 9.23 0 0 0-.24-2.19c-.317-1.31-1.048-2.31-2.18-3.043a6.3 6.3 0 0 0-1.862-.77c-.522-.112-1.075-.158-1.595-.172-.744-.02-1.09-.024-3.342-.024H9.227c-2.252 0-2.598.004-3.342.024-.52.014-1.073.06-1.595.172A6.3 6.3 0 0 0 2.43.888C1.298 1.621.567 2.621.25 3.934a9.23 9.23 0 0 0-.24 2.19C-.003 6.868-.006 7.21-.006 9.456v5.088c0 2.246.003 2.588.006 3.332.032 1.066.24 2.078.748 2.99.772 1.394 2.04 2.338 3.66 2.69.566.122 1.14.17 1.71.18.756.016 1.118.02 3.108.02h5.548c1.99 0 2.352-.004 3.108-.02.57-.01 1.144-.058 1.71-.18 1.62-.352 2.888-1.296 3.66-2.69.508-.912.716-1.924.748-2.99.003-.744.006-1.086.006-3.332V9.456c0-2.246-.003-2.588-.006-3.332zm-6.498 7.082l-3.486 1.998a1.5 1.5 0 0 1-2.25-1.3V9.456a1.5 1.5 0 0 1 2.25-1.3l3.486 1.998a1.5 1.5 0 0 1 0 2.6v.452z"/></svg>';

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function setOut(card) {
    if (card.getAttribute('data-gu-state') === 'out') return;
    card.setAttribute('data-gu-state', 'out');
    var q = function (s) { return card.querySelector(s); };
    if (q('[data-gu-label]')) q('[data-gu-label]').textContent = 'Out now, with Soul Shades';
    if (q('[data-gu-sub]')) q('[data-gu-sub]').textContent = q('[data-gu-sub]').getAttribute('data-out') || '';
    if (q('[data-gu-count]')) q('[data-gu-count]').hidden = true;
    if (q('[data-gu-note]')) q('[data-gu-note]').hidden = true;
    var p = q('[data-gu-primary]'), s = q('[data-gu-secondary]');
    if (p) { p.href = SPOTIFY; p.querySelector('span').textContent = 'Listen on Spotify'; }
    if (s) { s.href = APPLE; s.innerHTML = APPLE_ICON + ' <span>Apple Music</span>'; }
  }

  function tick(cards) {
    var ms = RELEASE - Date.now();
    cards.forEach(function (card) {
      if (ms <= 0) { setOut(card); return; }
      var set = function (k, v) { var el = card.querySelector('[data-gu-' + k + ']'); if (el) el.textContent = v; };
      set('days', Math.floor(ms / 86400000));
      set('hours', pad(Math.floor(ms / 3600000) % 24));
      set('minutes', pad(Math.floor(ms / 60000) % 60));
    });
    return ms > 0;
  }

  function motion(card) {
    var v = card.querySelector('[data-gu-motion]');
    if (!v) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var saveData = navigator.connection && navigator.connection.saveData;
    if (reduce || saveData || !('IntersectionObserver' in window)) { v.remove(); return; }
    v.addEventListener('playing', function () { v.classList.add('is-playing'); });
    new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) {
        if (v.preload === 'none') v.preload = 'auto';
        var p = v.play(); if (p && p.catch) p.catch(function () {});
      } else { v.pause(); }
    }, { rootMargin: '200px 0px' }).observe(v);
  }

  function init() {
    var cards = Array.prototype.slice.call(document.querySelectorAll('[data-gu-card]'));
    if (!cards.length) return;
    cards.forEach(motion);
    cards.forEach(function (card) {
      var buy = card.querySelector('[data-buy]');
      if (buy) buy.addEventListener('click', function () {
        if (typeof gtag === 'function') gtag('event', 'buy_click', { song: buy.getAttribute('aria-label'), page: location.pathname });
      });
    });
    if (tick(cards)) {
      var id = setInterval(function () { if (!tick(cards)) clearInterval(id); }, 30000);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
