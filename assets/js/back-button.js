/* Back button on every page except the homepage: a link at the top, and a small
   button in the bottom left corner once the visitor has scrolled past it.
   Came from another page here: goes back to it, at the place they left.
   Arrived straight from Google or a shared link: leads to the section this page
   belongs to (from the breadcrumb), or the homepage, and says so.
   Loaded on every page by global-inquire-cta.js. */
(function () {
  'use strict';
  if (window.jsmBack || location.pathname === '/' || /^\/admin/.test(location.pathname) || window.top !== window) return;
  window.jsmBack = true;

  function parent() {
    var crumbs = document.querySelectorAll('.mp-crumbs a[href], .crumbs a[href]'), last = crumbs[crumbs.length - 1];
    if (last) return { href: last.getAttribute('href'), name: last.textContent.trim() };
    if (/^\/blog\/./.test(location.pathname)) return { href: '/blog/', name: 'Blog' };
    return { href: '/', name: 'Home' };
  }
  // The last page before this one, skipping jumps within the page (#prices).
  function earlier() {
    if (!window.navigation || !navigation.currentEntry) return null;
    var list = navigation.entries();
    for (var i = navigation.currentEntry.index - 1; i >= 0; i--) if (list[i].url && new URL(list[i].url).pathname !== location.pathname) return list[i];
    return null;
  }
  var from = null, jumped = false;
  try { if (document.referrer) { var r = new URL(document.referrer); if (r.origin === location.origin && r.pathname !== location.pathname) from = r.href; } } catch (e) {}
  window.addEventListener('hashchange', function () { jumped = true; });

  function go(e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    var entry = earlier();
    if (entry) { e.preventDefault(); navigation.traverseTo(entry.key); }
    else if (!window.navigation && from && !jumped && history.length > 1) { e.preventDefault(); history.back(); }
  }

  function start() {
    var css = document.createElement('style');
    css.textContent =
      '.jsm-back{--jb-ivory:#F4EFE6;--jb-gold:#d4b872;--jb-ground:#0F0A1A;display:inline-flex;align-items:center;gap:8px;min-height:44px;color:var(--jb-ivory);font:500 15px/1.2 Inter,system-ui,sans-serif;letter-spacing:0;text-transform:none;text-decoration:none;white-space:nowrap;}' +
      '.jsm-back svg{flex:none;width:20px;height:20px;fill:currentColor;}' +
      '.jsm-back:focus-visible{outline:2px solid var(--jb-gold);outline-offset:3px;}' +
      '.jsm-back--top{position:absolute;z-index:30;top:102px;left:48px;}' +
      '.jsm-back--top:hover{color:var(--jb-gold);}' +
      '.jsm-back--float{position:fixed;z-index:890;left:24px;bottom:24px;padding:0 18px 0 13px;border:1px solid rgba(244,239,230,0.3);border-radius:999px;background:var(--jb-ground);box-shadow:0 12px 32px rgba(0,0,0,0.45);opacity:0;visibility:hidden;transform:translateY(16px);transition:opacity 200ms ease,transform 200ms ease,visibility 200ms;}' +
      '.jsm-back--float.is-on{opacity:1;visibility:visible;transform:none;}' +
      '.jsm-back--float:hover{border-color:var(--jb-gold);}' +
      '@media(max-width:900px){.jsm-back--top{top:16px;left:20px;}}' +
      '@media(max-width:480px){.jsm-back--float{left:12px;bottom:12px;}}' +
      '@media(max-width:350px){.jsm-back--float{padding:0 11px;}.jsm-back--float span{display:none;}}' +
      '@media(prefers-reduced-motion:reduce){.jsm-back--float{transition:none;}}' +
      '@media print{.jsm-back{display:none!important;}}';
    document.head.appendChild(css);

    var up = parent(), came = !!(earlier() || from), href = came && from ? from : up.href;
    function make(kind, label) {
      var a = document.createElement('a');
      a.className = 'jsm-back jsm-back--' + kind;
      a.href = href;
      a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z"/></svg><span></span>';
      a.lastChild.textContent = label;
      a.setAttribute('aria-label', came ? 'Back to the previous page' : 'Back to ' + up.name);
      a.addEventListener('click', go);
      return a;
    }
    var top = make('top', came ? 'Back' : 'Back to ' + up.name), float = make('float', 'Back');
    document.body.insertBefore(top, document.body.firstChild);
    document.body.appendChild(float);

    // Leave out the top link where the page already has one or the logo sits there.
    var own = Array.prototype.some.call(document.querySelectorAll('a'), function (a) { return a !== top && a !== float && /^\W*back to /i.test(a.textContent.trim()) && a.getBoundingClientRect().top + scrollY < 500; });
    var t = top.getBoundingClientRect(), hit = Array.prototype.some.call(document.querySelectorAll('nav img, header img, nav a'), function (n) {
      var b = n.getBoundingClientRect();
      return n !== top && b.width > 0 && b.height > 0 && b.left < t.right && b.right > t.left && b.top + 12 < t.bottom && b.bottom - 12 > t.top;
    });
    if (own || hit) { top.remove(); top = null; }

    // Sit above anything already fixed along the bottom left (the song list's selections bar).
    function lift() {
      float.style.bottom = '';
      var f = float.getBoundingClientRect(), up = 0;
      document.querySelectorAll('.summary, .nj-sticky-cta, [data-bottom-bar]').forEach(function (n) {
        var s = getComputedStyle(n), b = n.getBoundingClientRect();
        if (s.position === 'fixed' && s.display !== 'none' && b.height && b.left < f.right && b.right > f.left) up = Math.max(up, Math.min(b.height, 90));
      });
      if (up) float.style.bottom = up + 12 + 'px';
    }
    function show() { float.classList.toggle('is-on', !top || scrollY > 220); }
    lift(); show();
    addEventListener('scroll', show, { passive: true });
    addEventListener('resize', lift);
    addEventListener('load', lift);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
