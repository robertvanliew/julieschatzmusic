/* Share button for the photo and video info panels.
   - Any <button data-share> works. The viewers set button.shareInfo = function that
     returns { url, title, image, kind, own }; the video and photo pages use
     data-share-url, data-share-title, data-share-image and data-share-kind instead.
   - Phones open their own share sheet, which is the only way into Instagram, TikTok
     and Messages. Computers get a row of choices under the button.
   - Only the link is shared, never the file: media-protect.js still guards that.
   - Pinterest copies the picture itself, so it is offered for Julie's own media only.
   Loaded on every page by global-inquire-cta.js. Styles: assets/css/media-share.css. */
(function () {
  'use strict';
  var SITE = 'https://julieschatzmusic.com';
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5V20h14v-7.5"/></svg>';

  function live(u) { return SITE + String(u || '/').replace(/^https?:\/\/[^/]+/, ''); } // always the public address
  function infoFor(btn) {
    var d = btn.dataset, i = btn.shareInfo ? btn.shareInfo() : { url: d.shareUrl, title: d.shareTitle, image: d.shareImage, kind: d.shareKind, own: d.shareOwn !== 'false' };
    return { url: live(i.url || location.pathname), title: i.title || document.title, image: i.image ? live(i.image) : '', kind: i.kind || 'page', own: i.own !== false };
  }
  function track(method, i) {
    if (typeof window.gtag === 'function') window.gtag('event', 'share', { method: method, content_type: i.kind, item_id: i.url.replace(SITE, '') });
    if (typeof window.fbTrack === 'function') { try { window.fbTrack('Share', { content_name: i.title, content_category: i.kind, method: method }); } catch (e) {} }
  }
  function canSheet(i) { return !!navigator.share && (!navigator.canShare || navigator.canShare({ title: i.title, url: i.url })); }
  function sheet(i, failed) {
    navigator.share({ title: i.title, url: i.url }).then(function () { track('phone_share_sheet', i); }, function (e) {
      if (!e || e.name !== 'AbortError') failed();
    });
  }

  function shut() {
    document.querySelectorAll('.ms-panel').forEach(function (p) {
      if (p.owner) p.owner.setAttribute('aria-expanded', 'false');
      p.remove();
    });
  }
  function openPanel(btn, i) {
    var u = encodeURIComponent(i.url), t = encodeURIComponent(i.title), panel = document.createElement('div');
    panel.className = 'ms-panel';
    panel.owner = btn;
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', 'Share this ' + i.kind);
    var to = [
      ['Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + u],
      ['X', 'https://x.com/intent/post?text=' + t + '&url=' + u],
      ['WhatsApp', 'https://wa.me/?text=' + t + '%20' + u]
    ];
    if (i.own && i.image) to.push(['Pinterest', 'https://www.pinterest.com/pin/create/button/?url=' + u + '&media=' + encodeURIComponent(i.image) + '&description=' + t]);
    to.push(['LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + u], ['Email', 'mailto:?subject=' + t + '&body=' + t + '%0A' + u]);
    to.forEach(function (x) {
      var a = document.createElement('a');
      a.href = x[1]; a.textContent = x[0];
      if (x[0] !== 'Email') { a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('aria-label', 'Share on ' + x[0] + ', opens a new window'); }
      a.addEventListener('click', function () { track(x[0].toLowerCase(), i); });
      panel.appendChild(a);
    });
    var copy = document.createElement('button');
    copy.type = 'button'; copy.textContent = 'Copy link'; copy.className = 'ms-copy';
    copy.addEventListener('click', function () {
      function say(m) { copy.textContent = m; setTimeout(function () { copy.textContent = 'Copy link'; }, 2200); }
      function byHand() { window.prompt('Copy this link:', i.url); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(i.url).then(function () { say('Link copied'); track('copy_link', i); }, byHand); else byHand();
    });
    panel.appendChild(copy);
    if (canSheet(i)) {
      var more = document.createElement('button');
      more.type = 'button'; more.textContent = 'More apps';
      more.addEventListener('click', function () { sheet(i, function () {}); });
      panel.appendChild(more);
    }
    btn.parentNode.insertAdjacentElement('afterend', panel);
    btn.setAttribute('aria-expanded', 'true');
    panel.scrollIntoView({ block: 'nearest' });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-share]');
    if (!btn) return;
    var was = btn.getAttribute('aria-expanded') === 'true', i = infoFor(btn);
    shut();
    if (was) return;
    if (window.matchMedia('(pointer: coarse)').matches && canSheet(i)) sheet(i, function () { openPanel(btn, i); });
    else openPanel(btn, i);
  });
  document.addEventListener('jsm:media', shut); // another photo or clip is showing now

  function reveal() {
    document.querySelectorAll('button[data-share]').forEach(function (b) {
      if (!b.querySelector('svg')) b.insertAdjacentHTML('afterbegin', ICON);
      b.hidden = false;
    });
  }
  window.jsmShareIcon = ICON;
  var css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = '/assets/css/media-share.css';
  css.onload = css.onerror = reveal;
  document.head.appendChild(css);
})();
