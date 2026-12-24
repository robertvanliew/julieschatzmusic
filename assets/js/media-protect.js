/* Media protection for every page.
   Right-click, drag and long-press save are blocked on photos, videos and
   video cards (such as the homepage Performance Highlights), and a short
   notice points to the licensing page. Loaded on every page by
   global-inquire-cta.js. The highlight player (.ht) shows its own notice. */
(function () {
  'use strict';
  if (window.__jsmMediaProtect) return;
  window.__jsmMediaProtect = true;

  var LICENSE_PAGE = '/photo-licensing/';
  var SELECTOR = 'img, video, picture, .video-card, .pv-figure, .pv-dialog, .mphoto, .clip-frame, .clip-cinema__stage, [data-protect]';

  var css = document.createElement('style');
  css.textContent =
    'img, video { -webkit-touch-callout: none; -webkit-user-drag: none; }' +
    '.video-card, .pv-figure, .mphoto { -webkit-touch-callout: none; }' +
    '.mp-toast { --mp-panel: rgba(20,13,33,0.96); --mp-ivory: #F4EFE6; --mp-gold: #d4b872; --mp-line: rgba(244,239,230,0.22);' +
    ' position: fixed; left: 50%; bottom: 24px; z-index: 2147483000; max-width: min(440px, calc(100% - 32px));' +
    ' padding: 16px 20px; border: 1px solid var(--mp-line); border-radius: 10px; background: var(--mp-panel); color: var(--mp-ivory);' +
    ' font-family: Inter, system-ui, sans-serif; font-size: 14px; line-height: 1.5; box-shadow: 0 12px 40px rgba(0,0,0,0.45);' +
    ' opacity: 0; transform: translate(-50%, 8px); pointer-events: none; transition: opacity .2s ease, transform .2s ease; }' +
    '.mp-toast.is-on { opacity: 1; transform: translate(-50%, 0); pointer-events: auto; }' +
    '.mp-toast a { color: var(--mp-gold); }' +
    '.mp-toast a:focus-visible { outline: 2px solid var(--mp-gold); outline-offset: 2px; }' +
    '@media (prefers-reduced-motion: reduce) { .mp-toast { transition: none; } }';
  (document.head || document.documentElement).appendChild(css);

  var toast = null, timer = null;
  function notice(owner) {
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'mp-toast';
      toast.setAttribute('role', 'status');
    }
    // Inside an open viewer or cinema view, the notice has to sit in that layer.
    (document.querySelector('dialog[open]') || document.body).appendChild(toast);
    // A courtesy photo belongs to someone else, so it gets no licensing offer.
    if (owner) toast.textContent = 'This photo is shown courtesy of ' + owner + ' and is not available to download.';
    else toast.innerHTML = 'Photos and videos on this site are copyrighted. To use one, see <a href="' + LICENSE_PAGE + '">licensing</a>.';
    toast.classList.add('is-on');
    clearTimeout(timer);
    timer = setTimeout(function () { toast.classList.remove('is-on'); }, 3600);
  }

  function isProtected(t) {
    if (!t || !t.closest) return false;
    if (t.closest('.ht')) return false;
    return !!t.closest(SELECTOR);
  }

  document.addEventListener('contextmenu', function (e) {
    if (isProtected(e.target)) {
      e.preventDefault();
      var c = e.target.closest('[data-pv-courtesy]');
      notice(c ? c.getAttribute('data-pv-courtesy') : '');
    }
  });
  document.addEventListener('dragstart', function (e) {
    if (isProtected(e.target)) e.preventDefault();
  });
})();
