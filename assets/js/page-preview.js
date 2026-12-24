/* Page preview: a card that leads to another page opens a pop-out first.
   Cards: ".mp-related a", ".vchoose" and any "a[data-peek]". They stay ordinary
   links, so search engines, new-tab clicks and visitors without JavaScript go
   straight to the page. Everything shown is read from the page itself (its title,
   intro, photos, facts and section menu), so a preview can never be out of date.
   "Open the full page" grows the photo into the photo on the page it opens
   (view transition; browsers without it just open the page).
   Loaded on every page by global-inquire-cta.js. Styles: page-preview.css. */
(function () {
  'use strict';
  if (window.jsmPeek || !window.HTMLDialogElement || !window.DOMParser || !window.fetch) return;
  window.jsmPeek = true;
  var CARDS = '.mp-related a, a.vchoose, a[data-peek]';
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var pages = {}, dialog, group = [], at = 0, opener, leaving = false, turn = 0, shown;
  var X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 5 5 6.4l5.6 5.6L5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6z"/></svg>';
  var GO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6h-2V7.4l-4.8 4.8-1.4-1.4L16.6 6H14zM10 20H4v-6h2v2.6l4.8-4.8 1.4 1.4L7.4 18H10z"/></svg>';
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.7 5.3 8.3 6.7l5.3 5.3-5.3 5.3 1.4 1.4 6.7-6.7z"/></svg>';

  if (!document.querySelector('link[href*="page-preview.css"]')) {
    var css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = '/assets/css/page-preview.css';
    document.head.appendChild(css);
  }

  function cards() { return Array.prototype.slice.call(document.querySelectorAll(CARDS)); }
  function text(n) { return n ? n.textContent.replace(/\s+/g, ' ').trim() : ''; }

  function read(html, path) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var main = doc.querySelector('main'), h1 = main && main.querySelector('h1');
    if (!h1) throw new Error('nothing to preview');
    var media = main.querySelector('.mp-media') || main;
    var film = media.querySelector('.mp-film video');
    var photos = Array.prototype.map.call(media.querySelectorAll('.pv-open img, .mp-film img'), function (i) {
      return { src: i.getAttribute('src'), srcset: i.getAttribute('srcset') || '', alt: i.getAttribute('alt') || '' };
    }).slice(0, 4);
    if (film) {
      var s = film.querySelector('source');
      photos.unshift({ video: film.getAttribute('src') || (s && s.getAttribute('src')), src: film.getAttribute('poster'), alt: film.getAttribute('aria-label') || '' });
    }
    var body = main.querySelector('.mp-body') || main;
    var lead = Array.prototype.map.call(body.querySelectorAll('p'), text).filter(function (t) { return t.length > 60; })[0] || '';
    var facts = Array.prototype.map.call((main.querySelector('dl.mp-facts') || document.createElement('dl')).querySelectorAll('div'), function (d) {
      return [text(d.querySelector('dt')), text(d.querySelector('dd'))];
    }).filter(function (f) { return f[0] && f[1] && f[1].length < 130; }).slice(0, 4);
    var links = Array.prototype.map.call(main.querySelectorAll('.mp-bar a[href^="#"]'), function (a) { return [text(a), path + a.getAttribute('href')]; });
    return { title: text(h1), lead: lead, photos: photos.slice(0, 4), facts: facts, links: links };
  }
  function load(path) {
    if (!pages[path]) {
      pages[path] = fetch(path, { credentials: 'same-origin' }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.text();
      }).then(function (t) { return read(t, path); });
      pages[path].catch(function () { delete pages[path]; });
    }
    return pages[path];
  }

  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt) n.textContent = txt; return n; }
  function make() {
    dialog = el('dialog', 'peek');
    dialog.setAttribute('aria-labelledby', 'peekTitle');
    dialog.innerHTML =
      '<div class="peek__media"><div class="peek__glow" aria-hidden="true"></div><div class="peek__stage"></div><div class="peek__thumbs"></div></div>' +
      '<div class="peek__side"><div class="peek__top"><button type="button" class="peek__step peek__prev" aria-label="Previous page">' + ARROW + '</button><button type="button" class="peek__step peek__next" aria-label="Next page">' + ARROW + '</button><span class="peek__count" aria-live="polite"></span></div>' +
      '<div class="peek__text" tabindex="-1"><h2 id="peekTitle"></h2><p class="peek__lead"></p><dl class="peek__facts"></dl><div class="peek__jump"><h3>Go straight to</h3><div></div></div></div>' +
      '<div class="peek__foot"><a class="peek__go"><span>Open the full page</span>' + GO + '</a><a class="peek__date" href="/#inquire">Check your date</a></div></div>' +
      '<button type="button" class="peek__close" aria-label="Close preview">' + X + '</button>';
    document.body.appendChild(dialog);
    dialog.querySelector('.peek__close').addEventListener('click', close);
    dialog.querySelector('.peek__prev').addEventListener('click', function () { step(-1); });
    dialog.querySelector('.peek__next').addEventListener('click', function () { step(1); });
    dialog.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    dialog.addEventListener('click', function (e) {
      if (e.target === dialog) return close();
      var a = e.target.closest('a');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      if (a.classList.contains('peek__date')) {
        // Hand over to the page's own inquiry pop-up.
        e.preventDefault(); e.stopPropagation();
        history.replaceState(null, ''); shut();
        var link = el('a'); link.href = '/#inquire'; link.hidden = true;
        document.body.appendChild(link); link.click(); link.remove();
        return;
      }
      leaving = true;
      document.documentElement.classList.add('is-peek-leaving');
      dialog.classList.add('is-leaving');
    });
    dialog.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
    });
  }

  function stage(p) {
    var box = dialog.querySelector('.peek__stage'), n;
    if (p.video && !calm.matches) {
      n = document.createElement('video');
      n.muted = true; n.loop = true; n.autoplay = true; n.playsInline = true; n.disablePictureInPicture = true;
      n.poster = p.src; n.src = p.video; n.setAttribute('aria-label', p.alt);
    } else {
      n = document.createElement('img');
      n.sizes = '(max-width: 760px) 100vw, 960px';
      if (p.srcset) n.srcset = p.srcset;
      n.src = p.src; n.alt = p.alt;
    }
    n.setAttribute('data-protect', '');
    box.replaceChildren(n);
    dialog.querySelector('.peek__glow').style.backgroundImage = p.src ? 'url("' + p.src + '")' : '';
  }
  // Nothing in the preview should need scrolling: use smaller text first, then
  // leave out whole sentences and facts from the end (the full page has them all).
  function fit(page) {
    var box = dialog.querySelector('.peek__text'), lead = dialog.querySelector('.peek__lead'), facts = dialog.querySelector('.peek__facts');
    var said = page.lead.replace(/([\w)]{4}[.!?])\s+(?=[A-Z])/g, '$1\n').split('\n');
    function over() { return box.scrollHeight > box.clientHeight + 1; }
    dialog.classList.remove('is-snug');
    lead.textContent = page.lead;
    facts.replaceChildren.apply(facts, page.facts.map(function (f) {
      var d = el('div'); d.append(el('dt', '', f[0]), el('dd', '', f[1])); return d;
    }));
    if (over()) dialog.classList.add('is-snug');
    while (over() && said.length > 1) { said.pop(); lead.textContent = said.join(' '); }
    while (over() && facts.children.length > 1) facts.lastChild.remove();
  }
  function fill(card, page) {
    var q = function (s) { return dialog.querySelector(s); }, path = card.pathname, pic = card.querySelector('img');
    var photos = page && page.photos.length ? page.photos : pic ? [{ src: pic.currentSrc || pic.src, alt: pic.alt }] : [];
    dialog.classList.toggle('is-loading', !page);
    q('#peekTitle').textContent = page ? page.title : text(card.querySelector('.vchoose__title, span')) || text(card);
    q('.peek__lead').textContent = '';
    shown = page;
    q('.peek__count').textContent = group.length > 1 ? (at + 1) + ' of ' + group.length : '';
    dialog.querySelectorAll('.peek__step').forEach(function (b) { b.hidden = group.length < 2; });
    q('.peek__go').href = path;
    if (photos.length) stage(photos[0]); else q('.peek__stage').replaceChildren();
    q('.peek__thumbs').replaceChildren.apply(q('.peek__thumbs'), photos.length < 2 ? [] : photos.map(function (p, i) {
      var b = el('button'), im = el('img');
      b.type = 'button'; b.setAttribute('aria-label', 'Show ' + (p.video ? 'video' : 'photo') + ' ' + (i + 1) + ' of ' + photos.length); b.setAttribute('aria-pressed', String(!i));
      im.src = p.src; im.alt = ''; im.setAttribute('data-protect', ''); b.appendChild(im);
      b.addEventListener('click', function () {
        stage(p);
        b.parentNode.childNodes.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      });
      return b;
    }));
    q('.peek__facts').replaceChildren();
    var links = page ? page.links : [];
    q('.peek__jump').hidden = !links.length;
    q('.peek__jump div').replaceChildren.apply(q('.peek__jump div'), links.map(function (l) { var a = el('a', '', l[0]); a.href = l[1]; return a; }));
    if (page) fit(page);
    q('.peek__text').scrollTop = 0; dialog.scrollTop = 0;
  }
  function show() {
    var card = group[at], mine = ++turn, ready = false;
    var got = load(card.pathname).then(function (page) {
      ready = true;
      if (mine === turn && dialog.open) fill(card, page);
    }, function () { if (mine === turn && dialog.open) location.href = card.href; });
    // Only show the waiting state when the page really takes a moment.
    setTimeout(function () { if (!ready && mine === turn) fill(card, null); }, 60);
    [1, group.length - 1].forEach(function (d) { var n = group[(at + d) % group.length]; if (n !== card) load(n.pathname).catch(function () {}); });
    return got;
  }
  function step(d) { if (group.length > 1) { at = (at + d + group.length) % group.length; show(); } }
  function open(card) {
    if (!dialog) make();
    var box = card.closest('[data-peek-group], .mp-related__grid, .vertical-chooser-inner') || card.parentNode;
    group = Array.prototype.slice.call(box.querySelectorAll('a')).filter(function (a) { return a.matches(CARDS); });
    at = Math.max(0, group.indexOf(card));
    opener = card;
    fill(card, null);
    dialog.showModal();
    dialog.querySelector('.peek__text').focus({ preventScroll: true });
    history.pushState({ peek: 1 }, '');
    show();
    if (typeof gtag === 'function') gtag('event', 'page_preview', { target: card.pathname, page: location.pathname });
  }
  function shut() {
    if (!dialog || !dialog.open) return;
    turn++;
    dialog.close();
    dialog.querySelector('.peek__stage').replaceChildren();
    var back = group[at] || opener;
    if (back && back.isConnected) back.focus({ preventScroll: true });
  }
  // The phone's Back button closes the preview instead of leaving the page.
  function close() { if (history.state && history.state.peek) history.back(); else shut(); }
  window.addEventListener('popstate', shut);
  window.addEventListener('resize', function () { if (dialog && dialog.open && shown) fit(shown); });
  if (history.state && history.state.peek) history.replaceState(null, '');

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest(CARDS);
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button || a.origin !== location.origin) return;
    e.preventDefault();
    open(a);
  });
  ['pointerover', 'focusin', 'touchstart'].forEach(function (t) {
    document.addEventListener(t, function (e) {
      var a = e.target.closest && e.target.closest(CARDS);
      if (a && a.origin === location.origin) load(a.pathname).catch(function () {});
    }, { passive: true });
  });
  function mark() { cards().forEach(function (a) { a.setAttribute('aria-haspopup', 'dialog'); a.classList.add('has-peek'); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mark); else mark();

  // Only "Open the full page" animates; every other link opens as it always did.
  function quiet(e) { if (e.viewTransition) { e.viewTransition.ready.catch(function () {}); e.viewTransition.finished.catch(function () {}); } }
  window.addEventListener('pagereveal', quiet);
  window.addEventListener('pageswap', function (e) { quiet(e); if (e.viewTransition && (!leaving || calm.matches)) e.viewTransition.skipTransition(); });
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    leaving = false;
    document.documentElement.classList.remove('is-peek-leaving');
    if (dialog) dialog.classList.remove('is-leaving');
  });
})();
