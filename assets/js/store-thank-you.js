/* After payment: shows the buyer's downloads. The order number is taken out of the
   address bar at once so it is not copied or shared by accident. */
(function () {
  'use strict';
  var line = document.getElementById('tyLine'), list = document.getElementById('tyList'), order = new URLSearchParams(location.search).get('order'), tries = 0;
  try { if (order) sessionStorage.setItem('jsm-order', order); else order = sessionStorage.getItem('jsm-order'); } catch (e) {}
  if (order) history.replaceState(null, '', location.pathname);
  function say(t) { line.textContent = t; }
  function load() {
    fetch('/api/store/?order=' + encodeURIComponent(order), { cache: 'no-store' }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); }).then(function (r) {
      if (!r.ok) {
        if (r.j.pending && ++tries < 10) { say('Your payment is still going through. This page will update by itself.'); setTimeout(load, 3000); return; }
        say(r.j.error || 'Your downloads did not load. Please use the link in your email.'); return;
      }
      list.textContent = '';
      r.j.songs.forEach(function (s) {
        var li = document.createElement('li'), img = new Image(112, 112), text = document.createElement('div'), h = document.createElement('h2'), by = document.createElement('p'), files = document.createElement('div');
        img.src = s.cover; img.alt = ''; h.textContent = s.title; by.className = 'st-meta'; by.textContent = s.by; files.className = 'ty-files'; text.append(h, by);
        s.files.forEach(function (f, i) { var a = document.createElement('a'); a.className = 'st-btn' + (i ? '' : ' st-btn--main'); a.href = f.url; a.rel = 'noreferrer'; a.textContent = 'Download ' + f.label; a.setAttribute('aria-label', 'Download ' + s.title + ', ' + f.label); files.appendChild(a); });
        li.append(img, text, files); list.appendChild(li);
      });
      say(r.j.songs.length > 1 ? 'Your songs are ready. They are yours to keep.' : 'Your song is ready. It is yours to keep.');
      document.getElementById('tyNote').hidden = false;
      try { localStorage.removeItem('jsm-bag'); } catch (e) {}
      setTimeout(load, 13 * 60000); // file links last 15 minutes; keep them fresh while the page is open
    }).catch(function () { say('Your downloads did not load. Check your connection, then reload this page.'); });
  }
  if (order) load(); else say('Use the link in your email to open your downloads.');
})();
