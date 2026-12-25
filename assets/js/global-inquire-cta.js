/**
 * Global persistent inquiry CTA - floating bottom-right pill on every page.
 * Skips pages that already have their own inline sticky/floating CTA
 * (NJ landing modal, corporate call/inquiry modals) to avoid double-CTA collision.
 * Adds a small "Inquire" pill that appears after the user scrolls past the fold
 * and links to /#inquire (or a page-defined override via [data-inquire-href]).
 * Next to it: a "Text" pill (sms: link) on phones, where texting beats a form,
 * and a "15-min call" link that opens the call booker.
 */
(function () {
  'use strict';

  // Every inquiry link opens the form as a pop-up on the current page
  // (assets/js/inquiry-modal.js). Loaded before the skips below so pages
  // without the floating pill still get it.
  // Human check for every form that sends email (assets/js/form-guard.js).
  if (!document.querySelector('script[src*="form-guard.js"]')) {
    var guardScript = document.createElement('script');
    guardScript.src = '/assets/js/form-guard.js';
    guardScript.defer = true;
    document.head.appendChild(guardScript);
  }
  if (!document.querySelector('script[src*="inquiry-modal.js"]')) {
    var modalScript = document.createElement('script');
    modalScript.src = '/assets/js/inquiry-modal.js';
    modalScript.defer = true;
    document.head.appendChild(modalScript);
  }

  // Right-click, drag and long-press protection for photos, videos and
  // video cards on every page (assets/js/media-protect.js).
  if (!document.querySelector('script[src*="media-protect.js"]')) {
    var protectScript = document.createElement('script');
    protectScript.src = '/assets/js/media-protect.js';
    protectScript.defer = true;
    document.head.appendChild(protectScript);
  }
  // Position bar under rows that swipe sideways on phones (assets/js/swipe-bar.js).
  if (!document.querySelector('script[src*="swipe-bar.js"]')) {
    var swipeScript = document.createElement('script');
    swipeScript.src = '/assets/js/swipe-bar.js';
    swipeScript.async = true;
    document.head.appendChild(swipeScript);
  }
  // "Ask to use this video or photo" pop-up (assets/js/media-request.js).
  if (!document.querySelector('script[src*="media-request.js"]')) {
    var askScript = document.createElement('script');
    askScript.src = '/assets/js/media-request.js';
    askScript.defer = true;
    document.head.appendChild(askScript);
  }

  // Share button in the photo and video info panels (assets/js/media-share.js).
  if (!document.querySelector('script[src*="media-share.js"]')) {
    var shareScript = document.createElement('script');
    shareScript.src = '/assets/js/media-share.js';
    shareScript.defer = true;
    document.head.appendChild(shareScript);
  }

  // Holiday confetti and greeting, once per visitor, through January 10, 2027
  // (assets/js/holiday-confetti.js). Safe to delete after that.
  if (new Date() < new Date(2027, 0, 11) && !document.querySelector('script[src*="holiday-confetti.js"]')) {
    var holidayScript = document.createElement('script');
    holidayScript.src = '/assets/js/holiday-confetti.js';
    holidayScript.async = true;
    document.head.appendChild(holidayScript);
  }
  // Back button on every page but the homepage (assets/js/back-button.js).
  if (!document.querySelector('script[src*="back-button.js"]')) {
    var backScript = document.createElement('script');
    backScript.src = '/assets/js/back-button.js';
    backScript.defer = true;
    document.head.appendChild(backScript);
  }
  // Cards that lead to another page open a preview first (assets/js/page-preview.js).
  if (!document.querySelector('script[src*="page-preview.js"]')) {
    var peekScript = document.createElement('script');
    peekScript.src = '/assets/js/page-preview.js';
    peekScript.defer = true;
    document.head.appendChild(peekScript);
  }

  // Gold "Check your date" button at the right end of the desktop nav (styled
  // in nav-dropdown.css, shown at 1280px+). The homepage skips it: its hero
  // already carries the same button. The inquiry pop-up opens it in place.
  (function addNavCta() {
    var nav = document.querySelector('nav.site-nav:not(.finder-nav)');
    if (!nav || nav.querySelector('.nav-cta') || document.getElementById('lowerInquiryBtn')) return;
    var a = document.createElement('a');
    a.className = 'nav-cta';
    // Pages with their own inquiry form (bookings, venues) scroll to it.
    a.href = document.querySelector('#inquire form') ? '#inquire' : '/#inquire';
    a.textContent = 'Check your date';
    var ham = nav.querySelector('.nav-hamburger');
    if (ham) nav.insertBefore(a, ham); else nav.appendChild(a);
  })();

  // Skip if page already has an inline sticky CTA - prevents visual collision.
  if (document.querySelector('.nj-sticky-cta, .corp-cta-btn[data-corp-cta]')) return;
  // Skip if body opts out.
  if (document.body && document.body.hasAttribute('data-no-inquire-cta')) return;

  // Where the CTA points. Page can override via <body data-inquire-href="/foo">.
  var href = (document.body && document.body.getAttribute('data-inquire-href')) || '/#inquire';
  var label = (document.body && document.body.getAttribute('data-inquire-label')) || 'Inquire →';

  var style = document.createElement('style');
  style.textContent = [
    '.jsm-global-cta{',
      'position:fixed;right:24px;bottom:24px;z-index:900;',
      'padding:12px 22px;',
      'background:linear-gradient(90deg,#7B2CBF,#9333ea);',
      'color:#F4EFE6;text-decoration:none;',
      'font-family:"Inter",-apple-system,BlinkMacSystemFont,sans-serif;',
      'font-size:12px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;',
      'border-radius:999px;border:0;cursor:pointer;',
      'box-shadow:0 12px 32px rgba(123,44,191,0.45),0 0 0 1px rgba(255,255,255,0.06);',
      'opacity:0;transform:translateY(120%);',
      'transition:opacity 300ms cubic-bezier(0.23,1,0.32,1),transform 350ms cubic-bezier(0.32,0.72,0,1),filter 200ms;',
      'pointer-events:none;',
    '}',
    '.jsm-global-cta.is-visible{opacity:1;transform:translateY(0);pointer-events:auto;}',
    '.jsm-global-cta:hover{filter:brightness(1.12);}',
    '.jsm-global-cta:active{transform:translateY(0) scale(0.97);transition-duration:100ms;}',
    '.jsm-global-cta:focus-visible{outline:none;box-shadow:0 12px 32px rgba(123,44,191,0.45),0 0 0 3px rgba(212,184,114,0.5);}',
    '.jsm-global-cta.jsm-global-cta--text{right:auto;left:auto;background:#0F0A1A;color:#d4b872;border:1px solid rgba(212,184,114,0.6);box-shadow:0 12px 32px rgba(0,0,0,0.45);display:none;}',
    '.jsm-global-cta.jsm-global-cta--call{right:auto;left:auto;background:#0F0A1A;color:#F4EFE6;border:1px solid rgba(244,239,230,0.3);box-shadow:0 12px 32px rgba(0,0,0,0.45);}',
    '.jsm-global-cta-wrap{position:fixed;right:24px;bottom:24px;z-index:900;display:flex;gap:10px;align-items:center;}',
    '.jsm-global-cta-wrap .jsm-global-cta{position:static;}',
    '@media(hover:none) and (pointer:coarse){.jsm-global-cta.jsm-global-cta--text{display:inline-block;}.jsm-global-cta.jsm-global-cta--call{display:none;}}',
    '@media(max-width:480px){.jsm-global-cta-wrap{right:12px;bottom:12px;gap:8px;}.jsm-global-cta{padding:11px 16px;font-size:11px;}}',
    '@media print{.jsm-global-cta,.jsm-global-cta-wrap{display:none!important;}}'
  ].join('');
  document.head.appendChild(style);

  var wrap = document.createElement('div');
  wrap.className = 'jsm-global-cta-wrap';

  // Phones: tap-to-text. Desktop: the 15-minute call booker instead.
  var text = document.createElement('a');
  text.className = 'jsm-global-cta jsm-global-cta--text';
  text.href = 'sms:+16313659554?&body=' + encodeURIComponent('Hi Julie, I found you on julieschatzmusic.com. ');
  text.textContent = 'Text Julie';
  text.addEventListener('click', function () { if (typeof gtag === 'function') gtag('event', 'text_julie_click', { page: location.pathname }); });
  wrap.appendChild(text);

  var call = document.createElement('a');
  call.className = 'jsm-global-cta jsm-global-cta--call';
  call.href = '/corporate-events/#request-call';
  call.textContent = '15-min call';
  call.addEventListener('click', function () { if (typeof gtag === 'function') gtag('event', 'call_booker_click', { page: location.pathname }); });
  wrap.appendChild(call);

  var el = document.createElement('a');
  el.className = 'jsm-global-cta';
  el.href = href;
  el.textContent = label;
  el.setAttribute('data-jsm-global-cta', '');
  wrap.appendChild(el);
  document.body.appendChild(wrap);

  // Show after user scrolls past 60% of first viewport (past the fold).
  var threshold = Math.max(300, window.innerHeight * 0.6);
  var shown = false;
  function onScroll() {
    var scrolled = window.pageYOffset || document.documentElement.scrollTop;
    var visible = scrolled > threshold;
    if (visible !== shown) {
      shown = visible;
      el.classList.toggle('is-visible', shown);
      text.classList.toggle('is-visible', shown);
      call.classList.toggle('is-visible', shown);
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () {
    threshold = Math.max(300, window.innerHeight * 0.6);
    onScroll();
  });
  onScroll();

  el.addEventListener('click', function () {
    if (typeof gtag === 'function') gtag('event', 'global_cta_click', { page: location.pathname });
    if (typeof fbq === 'function') fbq('track', 'Lead', { content_name: 'Global site inquiry CTA' });
  });
})();
