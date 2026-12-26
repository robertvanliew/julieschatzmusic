/* "Read the license" opens on top of the page, so nobody has to leave what they are buying.
 * Works on any link to the pages below. Without JavaScript, or with Ctrl/Cmd click, the link opens the page as usual.
 * In checkout the pop-up also has an "I agree" button, which ticks the box behind it. */
(function () {
  'use strict';
  var PAGES = ['/sample-pack-license/', '/beat-license/'];
  if (PAGES.indexOf(location.pathname) > -1 || !window.HTMLDialogElement || !window.fetch) return;

  var CSS = '.lic{position:fixed;inset:0;width:min(720px,calc(100% - 48px));max-width:none;height:fit-content;max-height:min(820px,calc(100dvh - 48px));margin:auto;padding:0;overflow:hidden;border:1px solid rgba(244,239,230,.18);border-radius:8px;background:#1d0f33;color:#f4efe6;font:17px/1.6 Inter,system-ui,sans-serif;text-align:left}' +
    '.lic[open]{display:flex;flex-direction:column;animation:lic-in .28s cubic-bezier(.2,.8,.2,1)}' +
    '.lic::backdrop{background:rgba(8,4,16,.82)}' +
    '@keyframes lic-in{from{opacity:0;transform:translateY(24px)}}' +
    '.lic__top{flex:none;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 16px 16px 32px;border-bottom:1px solid rgba(244,239,230,.14)}' +
    '.lic h2{margin:0;font:400 28px/1.2 "Playfair Display",Georgia,serif;letter-spacing:-.01em;text-transform:none;color:#fff;outline:none}' +
    '.lic__x{flex:none;display:flex;align-items:center;justify-content:center;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:none;color:#fff;cursor:pointer}' +
    '.lic__x:hover{background:rgba(255,255,255,.12)}.lic__x svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2}' +
    '.lic__body{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;padding:24px 32px 32px}' +
    '.lic__body h3{margin:28px 0 8px;font:600 18px/1.4 Inter,system-ui,sans-serif;letter-spacing:0;text-transform:none;color:#fff}' +
    '.lic__body p{max-width:62ch;margin:0 0 10px;font:inherit;color:rgba(244,239,230,.86)}' +
    '.lic__body ul{max-width:62ch;margin:0 0 10px;padding-left:22px;list-style:disc;color:rgba(244,239,230,.86)}.lic__body li{margin:6px 0 0;font:inherit;color:inherit}' +
    '.lic a{color:#fff;text-decoration:underline;text-decoration-color:#d4b872;text-underline-offset:4px}' +
    '.lic__foot{flex:none;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 24px;padding:14px 32px calc(14px + env(safe-area-inset-bottom));border-top:1px solid rgba(244,239,230,.14)}' +
    '.lic__foot a{display:inline-flex;align-items:center;min-height:44px;font-size:16px}' +
    '.lic__ok{min-height:48px;padding:0 28px;border:0;border-radius:999px;background:#7b2cbf;color:#fff;font:600 16px/1 Inter,system-ui,sans-serif;cursor:pointer}.lic__ok:hover{background:#8d3fd1}' +
    '.lic :focus-visible{outline:2px solid #d4b872;outline-offset:3px}.lic h2:focus-visible{outline:none}' +
    '@media(max-width:600px){.lic{inset:auto 0 0;width:100%;max-height:88dvh;margin:0;border-width:1px 0 0;border-radius:16px 16px 0 0}.lic__top{padding:10px 10px 10px 20px}.lic h2{font-size:25px}.lic__body{padding:16px 20px 24px}.lic__foot{padding:12px 20px calc(12px + env(safe-area-inset-bottom))}.lic__ok{flex:1 1 auto}}' +
    '@media(prefers-reduced-motion:reduce){.lic[open]{animation:none}}';

  var got = {}, box = null, title, body, down, ok, tick = null, scroll = '', held = false;

  function get(path) {
    return got[path] || (got[path] = fetch(path).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (t) {
      var main = new DOMParser().parseFromString(t, 'text/html').querySelector('main.st-license'); if (!main) throw new Error('no license');
      return main;
    }).catch(function (e) { delete got[path]; throw e; }));
  }
  function build() {
    var css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
    box = document.createElement('dialog'); box.className = 'lic'; box.setAttribute('aria-labelledby', 'licTitle');
    box.innerHTML = '<div class="lic__top"><h2 id="licTitle" tabindex="-1"></h2><button type="button" class="lic__x" aria-label="Close the license"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>' +
      '<div class="lic__body" tabindex="0" role="region" aria-labelledby="licTitle"></div><div class="lic__foot"><a download>Download this license</a><button type="button" class="lic__ok"></button></div>';
    document.body.appendChild(box);
    title = box.querySelector('h2'); body = box.querySelector('.lic__body'); down = box.querySelector('.lic__foot a'); ok = box.querySelector('.lic__ok');
    box.querySelector('.lic__x').addEventListener('click', function () { box.close(); });
    box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
    // Escape closes the license only, not the checkout under it.
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') e.stopPropagation(); });
    ok.addEventListener('click', function () {
      if (tick && !tick.checked) { tick.checked = true; tick.dispatchEvent(new Event('change', { bubbles: true })); }
      box.close();
    });
    box.addEventListener('close', function () {
      document.documentElement.style.overflow = scroll;
      if (held) { held = false; history.back(); }
    });
    // The phone's Back button closes the license instead of leaving the page.
    window.addEventListener('popstate', function () { if (held) { held = false; box.close(); } });
  }
  function fill(main) {
    body.textContent = '';
    [].forEach.call(main.children, function (el) {
      if (el.matches('header')) { var lede = el.querySelector('p'); if (lede) body.appendChild(document.importNode(lede, true)); return; }
      if (el.querySelector('a.st-link')) return; // the page's own download and back links
      el = document.importNode(el, true);
      [].forEach.call(el.querySelectorAll('h2'), function (h) { var n = document.createElement('h3'); n.textContent = h.textContent; h.replaceWith(n); });
      while (el.matches('section') && el.firstChild) body.appendChild(el.firstChild);
      if (!el.matches('section')) body.appendChild(el);
    });
    var file = main.querySelector('a[download]'); down.hidden = !file; if (file) { down.href = file.getAttribute('href'); down.setAttribute('download', file.getAttribute('download')); }
    body.scrollTop = 0;
  }
  function open(path, link) {
    if (!box) build();
    var row = link.closest('label'); tick = row && row.querySelector('input[type=checkbox]');
    ok.textContent = tick && !tick.checked ? 'I agree' : 'Done';
    title.textContent = path === '/beat-license/' ? 'Beat License' : 'Sample Pack License';
    body.textContent = 'Opening the license.'; down.hidden = true;
    scroll = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    box.showModal(); title.focus({ preventScroll: true });
    history.pushState({ license: 1 }, ''); held = true;
    if (typeof gtag === 'function') gtag('event', 'license_open', { license: path, page_path: location.pathname });
    get(path).then(fill, function () {
      ok.textContent = 'Done'; tick = null; // nothing was shown, so there is nothing to agree to yet
      body.innerHTML = '<p>The license did not load. <a target="_blank" rel="noopener">Open it in a new tab</a>.</p>'; body.querySelector('a').href = path;
    });
  }
  function find(e) {
    var a = e.target.closest && e.target.closest('a[href]');
    return a && a.origin === location.origin && PAGES.indexOf(a.pathname) > -1 && !a.closest('.lic') ? a : null;
  }
  document.addEventListener('pointerover', function (e) { var a = find(e); if (a) get(a.pathname).catch(function () {}); }, { passive: true });
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    var a = find(e); if (!a) return;
    e.preventDefault(); open(a.pathname, a);
  });
})();
