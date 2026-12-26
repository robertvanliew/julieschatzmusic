/* After payment: shows the buyer's downloads. The order number is taken out of the
   address bar at once so it is not copied or shared by accident. */
(function () {
  'use strict';
  var line = document.getElementById('tyLine'), list = document.getElementById('tyList'), order = new URLSearchParams(location.search).get('order'), free = new URLSearchParams(location.search).get('free'), tries = 0;
  // Kept for this tab only, so a reload still works
  if (free) order = 'free:' + free;
  try { if (order) sessionStorage.setItem('jsm-order', order); else order = sessionStorage.getItem('jsm-order'); } catch (e) {}
  if (order) history.replaceState(null, '', location.pathname);
  function say(t) { line.textContent = t; }
  function load() {
    fetch('/api/store/?' + (order.indexOf('free:') ? 'order=' + encodeURIComponent(order) : 'free=' + encodeURIComponent(order.slice(5))), { cache: 'no-store' }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); }).then(function (r) {
      if (!r.ok) {
        if (r.j.pending && ++tries < 10) { say('Your payment is still going through. This page will update by itself.'); setTimeout(load, 3000); return; }
        say(r.j.error || 'Your downloads did not load. Please use the link in your email.'); return;
      }
      list.textContent = '';
      r.j.items.forEach(function (s) {
        var li = document.createElement('li'), img = new Image(112, 112), text = document.createElement('div'), h = document.createElement('h2'), by = document.createElement('p'), files = document.createElement('div');
        img.src = s.cover; img.alt = ''; h.textContent = s.title; by.className = 'st-meta'; by.textContent = s.by; files.className = 'ty-files'; text.append(h, by);
        s.files.forEach(function (f, i) { var a = document.createElement('a'); a.className = 'st-btn' + (i ? '' : ' st-btn--main'); a.href = f.url; a.rel = 'noreferrer'; a.textContent = 'Download ' + f.label; a.setAttribute('aria-label', 'Download ' + s.title + ', ' + f.label); files.appendChild(a); });
        li.append(img, text, files); list.appendChild(li);
      });
      say((r.j.more ? 'Your extra means a lot. ' : '') + (r.j.items.length > 1 ? 'Everything is ready. It is all yours to keep.' : r.j.items[0].title + ' is ready. It is yours to keep.'));
      document.getElementById('tyNote').hidden = false;
      if (r.j.print) framed(r.j.print);
      if (order.indexOf('free:')) try { localStorage.removeItem('jsm-bag'); } catch (e) {}
      setTimeout(load, 50 * 60000); // file links last an hour; keep them fresh while the page is open
    }).catch(function () { say('Your downloads did not load. Check your connection, then reload this page.'); });
  }
  // The finished print: the same lines and the same gold the buyer saw while choosing
  var hung = false;
  function framed(p) {
    if (hung) return; hung = true;
    var Art = window.JSMArt, area = document.getElementById('tyPrint'), c = document.getElementById('tyArt'), state = document.getElementById('tyState'), share = document.getElementById('tyShare'), img = new Image(), W = 1600, H = 2000, M = 120;
    var much = Art.level(Art.at(p.more)), day = new Date(p.on * 1000).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    img.onload = function () {
      Promise.all([fetch('/assets/beats/bars.json').then(function (r) { return r.json(); }).catch(function () { return {}; }), document.fonts ? document.fonts.load('400 96px "Playfair Display"') : 0, document.fonts ? document.fonts.load('400 34px Inter') : 0]).then(function (got) {
        var art = Art.engrave(img, p.seed, W - M * 2), g, wave = got[0][p.id] || [], full = document.createElement('canvas');
        area.hidden = false; full.width = W; full.height = H; c.width = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1)); c.height = Math.round(c.width * H / W);
        function draw(gold, on) {
          on = on || c; g = on.getContext('2d'); g.setTransform(on.width / W, 0, 0, on.width / W, 0, 0);
          g.fillStyle = '#1d0f33'; g.fillRect(0, 0, W, H); Art.paint(g, art, M, M, W - M * 2, gold, wave, 0, 0);
          g.fillStyle = '#f4efe6'; g.textBaseline = 'alphabetic'; var size = 104; do { g.font = '400 ' + size + 'px "Playfair Display", Georgia, serif'; size -= 4; } while (g.measureText(p.title).width > W - M * 2 && size > 40);
          g.fillText(p.title, M, 1690); g.font = '400 38px Inter, system-ui, sans-serif'; g.fillStyle = 'rgba(244,239,230,0.8)'; g.fillText(p.by, M, 1766); g.fillText(day, M, 1880);
          var end = 'julieschatzmusic.com'; g.fillText(end, W - M - g.measureText(end).width, 1880);
        }
        c.setAttribute('aria-label', 'Your print of ' + p.title + ', engraved in ' + (much >= 1 ? 'gold' : much ? 'ivory and gold' : 'ivory') + ' lines');
        document.getElementById('tyPrintSay').textContent = 'The cover of ' + p.title.replace(/ and more$/, '') + ', engraved for this order.' + (much ? ' The gold is what you added.' : '') + ' Nobody else has these lines.';
        if (p.note) { var q = document.getElementById('tyLetter'); q.firstChild.textContent = p.note; q.hidden = false; }
        if (much && !matchMedia('(prefers-reduced-motion: reduce)').matches) { var began = 0; draw(0); requestAnimationFrame(function rise(ms) { began = began || ms; var k = Math.min(1, Math.max(0, ms - began - 500) / 2200); draw(much * (1 - Math.pow(1 - k, 4))); if (k < 1) requestAnimationFrame(rise); }); } else draw(much);
        function file(then) { draw(much, full); full.toBlob(function (b) { if (b) then(new File([b], p.title + ' print - Julie Schatz.png', { type: 'image/png' })); else state.textContent = 'The picture could not be made. Please try again.'; }, 'image/png'); }
        document.getElementById('tySave').addEventListener('click', function () { file(function (f) { var a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000); state.textContent = 'Saved to your downloads.'; }); });
        try { share.hidden = !(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] })); } catch (e) {}
        share.addEventListener('click', function () { file(function (f) { navigator.share({ files: [f], title: p.title }).catch(function (e) { if (e.name !== 'AbortError') state.textContent = 'Sharing did not open. You can save the print instead.'; }); }); });
      });
    };
    img.src = p.cover;
  }
  if (order) load(); else say('Use the link in your email to open your downloads.');
})();
