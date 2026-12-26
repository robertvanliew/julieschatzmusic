/* "Send Julie your date" under the song finder picks: opens the inquiry form with
 * the chosen song in the message (assets/js/inquiry-modal.js reads ?song=).
 * The song is the one they saved to their plan, or their top pick. */
(function () {
  'use strict';
  var link = document.querySelector('.ask-live a'), list = document.getElementById('picks') || document.getElementById('song-list');
  if (!link || !list) return;
  function title(card) {
    var t = card && (card.querySelector('.song-title') || card.querySelector('h3'));
    return t ? t.textContent.trim() : '';
  }
  function use(card) { var t = title(card); link.href = '/#inquire' + (t ? '?song=' + encodeURIComponent(t) : ''); }
  function first() { use(list.querySelector('.pick, .song-card')); }
  new MutationObserver(first).observe(list, { childList: true }); // new picks: back to the top one
  list.addEventListener('click', function (e) {
    var b = e.target.closest('[data-save], .jsm-save-plan');
    if (b) use(b.closest('.pick, .song-card'));
  });
  first();
})();
