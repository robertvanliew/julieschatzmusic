/* Julie's store: previews, the bag and the checkout window. Payment runs in Stripe's
   own form inside the page; card details never touch this site. Server: api/store.js. */
(function () {
  'use strict';
  var songs = JSON.parse(document.getElementById('stSongs').textContent);
  var bagBar = document.getElementById('stBag'), pay = document.getElementById('stPay');
  var status = pay.querySelector('.st-status'), box = document.getElementById('stForm');
  var bag = [], form = null, turn = 0;
  function usd(c) { return '$' + (c % 100 ? (c / 100).toFixed(2) : c / 100); }
  function sum(ids) { return ids.reduce(function (n, id) { return n + songs[id].price; }, 0); }
  function report(name, extra) { if (typeof gtag === 'function') gtag('event', name, extra); }
  function items(ids) { return { currency: 'USD', value: sum(ids) / 100, items: ids.map(function (id) { return { item_id: id, item_name: songs[id].title, price: songs[id].price / 100 }; }) }; }

  function post(body) {
    return fetch('/api/store/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, code: r.status, j: j }; }); });
  }

  // Previews, one at a time. The scrub bar is the preview's real sound, like the video players
  // (scripts/build-store-waves.js). Pack previews also name the sample being played.
  var waves = JSON.parse(document.getElementById('stWaves').textContent), audio = new Audio(), on = null; audio.preload = 'none';
  function clock(t) { t = Math.floor(t); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
  function bars(list) {
    return '<svg viewBox="0 0 ' + list.length * 4 + ' 100" preserveAspectRatio="none" aria-hidden="true">' + list.map(function (h, i) {
      return '<rect x="' + (i * 4 + 0.75) + '" y="' + (100 - h) / 2 + '" width="2.5" height="' + h + '"/>';
    }).join('') + '</svg>';
  }
  function meta(b) { var n = b.parentNode; while (n && !n.querySelector('.st-meta')) n = n.parentNode; return n.querySelector('.st-meta'); }
  function label(b, playing) { b.classList.toggle('is-on', playing); b.setAttribute('aria-label', (playing ? 'Pause the' : 'Play a') + ' preview of ' + b.dataset.name); }
  function still() { // back to the plain cover
    if (!on) return;
    label(on.b, false); on.bar.remove(); on.b.parentNode.classList.remove('is-live'); if (on.meta) on.meta.textContent = on.was; on = null;
  }
  function progress() {
    if (!on) return;
    var d = audio.duration || on.f.d, t = Math.min(audio.currentTime || 0, d);
    on.done.style.clipPath = 'inset(0 ' + (100 - t / d * 100) + '% 0 0)';
    on.time.textContent = clock(t) + ' / ' + clock(d);
    on.track.setAttribute('aria-valuenow', Math.round(t)); on.track.setAttribute('aria-valuetext', clock(t) + ' of ' + clock(d));
    if (on.f.heard) { var now = on.f.heard[Math.min(on.f.heard.length - 1, Math.floor(t / d * on.f.heard.length))]; if (on.meta.textContent !== now) on.meta.textContent = now; }
  }
  function tick() { progress(); if (on && !audio.paused) requestAnimationFrame(tick); }
  function seek(t) { audio.currentTime = Math.max(0, Math.min(t, (audio.duration || on.f.d) - 0.05)); progress(); }
  function open(b) {
    still();
    var f = waves[b.dataset.song], bar = document.createElement('div'), drag = false;
    bar.className = 'st-wavebar';
    bar.innerHTML = '<div class="st-track" role="slider" tabindex="0" aria-valuemin="0"><span class="st-wave">' + bars(f.w) + '</span><span class="st-wave st-wave--done">' + bars(f.w) + '</span></div><span class="st-time"></span>';
    b.parentNode.appendChild(bar); b.parentNode.classList.add('is-live');
    var track = bar.firstChild, m = f.heard ? meta(b) : null;
    on = { b: b, f: f, bar: bar, track: track, done: track.lastChild, time: bar.lastChild, meta: m, was: m && m.textContent };
    track.setAttribute('aria-label', 'Position in the preview of ' + b.dataset.name); track.setAttribute('aria-valuemax', Math.round(f.d));
    function to(x) { var r = track.getBoundingClientRect(); seek((x - r.left) / r.width * (audio.duration || f.d)); }
    track.addEventListener('pointerdown', function (e) { drag = true; try { track.setPointerCapture(e.pointerId); } catch (x) {} to(e.clientX); });
    track.addEventListener('pointermove', function (e) { if (drag) to(e.clientX); });
    ['pointerup', 'pointercancel'].forEach(function (n) { track.addEventListener(n, function () { drag = false; }); });
    track.addEventListener('keydown', function (e) {
      var step = { ArrowRight: 2, ArrowUp: 2, ArrowLeft: -2, ArrowDown: -2 }[e.key];
      if (step) { e.preventDefault(); seek(audio.currentTime + step); }
      else if (e.key === 'Home') { e.preventDefault(); seek(0); }
      else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); b.click(); }
    });
    audio.src = b.dataset.preview; progress();
    report('preview_play', { item_name: b.dataset.name });
  }
  document.querySelectorAll('.st-play').forEach(function (b) {
    b.addEventListener('click', function () {
      if (on && on.b === b && !audio.paused) { audio.pause(); return; }
      if (!on || on.b !== b) open(b);
      label(b, true);
      audio.play().catch(function (e) { if (e.name !== 'AbortError' && on && on.b === b) still(); });
    });
  });
  audio.addEventListener('play', tick);
  audio.addEventListener('pause', function () { if (on) label(on.b, false); });
  audio.addEventListener('seeked', progress);
  audio.addEventListener('ended', still);

  // Bag, remembered on this device
  try { bag = JSON.parse(localStorage.getItem('jsm-bag') || '[]').filter(function (id) { return Object.prototype.hasOwnProperty.call(songs, id); }); } catch (e) { bag = []; }
  function holder(id) { return bag.filter(function (b) { return b !== id && (songs[b].has || []).indexOf(id) > -1; })[0]; }
  function add(id) {
    if (songs[id].has) bag = bag.filter(function (b) { return songs[id].has.indexOf(b) < 0; }); // the bundle has them already
    if (bag.indexOf(id) < 0) bag.push(id);
  }
  // The bundle that would cost less than, or barely more than, the packs already chosen
  function better() {
    var best = null;
    Object.keys(songs).forEach(function (b) {
      if (!songs[b].has || bag.indexOf(b) > -1) return;
      var mine = bag.filter(function (id) { return songs[b].has.indexOf(id) > -1; }), save = sum(mine) - songs[b].price;
      if (mine.length > 1 && save > -1500 && (!best || save > best.save)) best = { id: b, save: save };
    });
    return best;
  }
  var offer = null;
  function paint() {
    try { localStorage.setItem('jsm-bag', JSON.stringify(bag)); } catch (e) {}
    document.querySelectorAll('[data-bag]').forEach(function (b) {
      var is = bag.indexOf(b.dataset.bag) > -1, inside = holder(b.dataset.bag);
      b.disabled = !!inside;
      b.setAttribute('aria-pressed', String(is)); b.textContent = inside ? 'In your bundle' : is ? 'In your bag' : 'Add to bag';
    });
    offer = better();
    var save = bagBar.querySelector('.st-save');
    save.hidden = !offer;
    if (offer) save.textContent = 'Get ' + songs[offer.id].title.replace('All', 'all').replace(' sample', '') + (offer.save > 0 ? ' for ' + usd(offer.save) + ' less' : offer.save === 0 ? ' for the same price' : ' for ' + usd(-offer.save) + ' more');
    bagBar.hidden = !bag.length;
    document.body.style.paddingBottom = bag.length ? bagBar.offsetHeight + 'px' : '';
    dispatchEvent(new Event('resize')); // the floating Back button moves above the bar
    bagBar.querySelector('p').textContent = bag.length ? bag.length + (bag.length === 1 ? ' item, ' : ' items, ') + usd(sum(bag)) : '';
  }
  document.querySelectorAll('[data-bag]').forEach(function (b) {
    b.addEventListener('click', function () {
      var id = b.dataset.bag, i = bag.indexOf(id);
      if (i > -1) bag.splice(i, 1); else { add(id); report('add_to_cart', items([id])); }
      paint();
    });
  });
  bagBar.querySelector('.st-save').addEventListener('click', function () { if (offer) { report('bundle_upgrade', items([offer.id])); add(offer.id); paint(); } });
  bagBar.querySelector('.st-clear').addEventListener('click', function () { bag = []; paint(); });
  bagBar.querySelector('.st-btn--main').addEventListener('click', function () { choose(bag.slice()); });
  document.querySelectorAll('[data-buy]').forEach(function (b) { b.addEventListener('click', function () { choose([b.dataset.buy]); }); });

  function stripeJs() {
    if (window.Stripe) return Promise.resolve();
    return new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = 'https://js.stripe.com/endive/stripe.js'; s.onload = ok; s.onerror = function () { s.remove(); no(new Error('stripe')); };
      document.head.appendChild(s);
    });
  }
  // Not showModal(): that would trap Stripe's bank-check window, which it adds to the page itself.
  var back = null, scrim = document.createElement('div');
  scrim.className = 'st-scrim'; scrim.hidden = true; scrim.addEventListener('click', function () { pay.close(); });
  document.body.append(scrim, pay);
  function behind(on) {
    scrim.hidden = !on; document.querySelector('.page').inert = on; document.documentElement.style.overflow = on ? 'hidden' : '';
  }
  function clean() { if (form) { form.destroy(); form = null; } box.textContent = ''; }
  function problem(text, ids) {
    status.textContent = text + ' ';
    if (ids.length === 1) { var a = document.createElement('a'), o = songs[ids[0]].other; a.href = o[1]; a.target = '_blank'; a.rel = 'noopener'; a.textContent = o[0]; status.appendChild(a); }
  }

  // Step one: the listed price, or more
  var give = document.getElementById('stGive'), sumBox = give.elements.sum, change = pay.querySelector('.st-change');
  var MOST = 50000, chosen = [], more = 0, quick = give.querySelector('.st-quick');
  function gift() { return chosen.length > 0 && chosen.every(function (id) { return songs[id].gift; }); } // only remixes chosen: the amount is a donation
  function needsLicense() { return chosen.some(function (id) { return songs[id].license; }); }
  function amounts() { // the price and three round amounts above it, one tap each
    var base = sum(chosen); quick.textContent = '';
    (gift() ? [] : [base]).concat([300, 500, 1000, 2000, 3000, 4000, 5000, 7500, 10000, 15000, 20000, 30000, 40000, 50000].filter(function (c) { return gift() ? c >= base : c >= 500 && c > base * 1.15; }).slice(0, gift() ? 4 : 3)).forEach(function (c) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = usd(c); b.dataset.sum = c; b.addEventListener('click', function () { setMore(c - base); }); quick.appendChild(b);
    });
  }
  function setMore(cents, typing) {
    more = Math.max(0, Math.min(MOST, cents));
    var base = sum(chosen), total = usd(base + more);
    if (!typing) sumBox.value = total.slice(1);
    sumBox.style.width = Math.max(1, sumBox.value.length) * 0.52 + 0.1 + 'em';
    give.querySelector('.st-give__say').textContent = more && !gift() ? usd(base) + ' price, plus ' + usd(more) + ' from you' : '';
    give.querySelector('.st-give__go').textContent = gift() ? 'Donate ' + total + ' and download' : 'Continue with ' + total;
    give.classList.toggle('has-more', more > 0);
    [].forEach.call(quick.children, function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.sum) === base + more)); });
    order();
  }
  function order() {
    var list = pay.querySelector('ul'), one = gift() && chosen.length === 1; list.textContent = '';
    function row(img, title, cents) { var li = document.createElement('li'), name = document.createElement('span'), cost = document.createElement('span'); name.textContent = title; cost.textContent = usd(cents); li.append(img, name, cost); list.appendChild(li); }
    chosen.forEach(function (id) { var img = new Image(56, 56); img.src = songs[id].cover; img.alt = ''; row(img, songs[id].title, songs[id].price + (one ? more : 0)); });
    if (more && !one) { var mark = document.createElement('i'); mark.className = 'st-pay__mark'; mark.innerHTML = '<svg viewBox="0 0 56 56" aria-hidden="true"><path d="M8 24q5-9 10 0t10 0 10 0 10 0M8 36q5-9 10 0t10 0 10 0 10 0"/></svg>'; row(mark, gift() ? 'Added to your donation' : 'Extra from you', more); }
    pay.querySelector('.st-total').innerHTML = '<span>Total</span><span>' + usd(sum(chosen) + more) + '</span>';
  }
  function choose(ids) {
    if (!ids.length) return;
    turn++; audio.pause(); still(); clean(); chosen = ids; status.textContent = '';
    give.querySelector('h3').textContent = gift() ? 'Choose your donation' : 'Choose what you pay';
    give.querySelector('.st-give__name').textContent = gift() ? 'Donation in US dollars' : 'Amount in US dollars';
    give.querySelector('.st-give__lead').textContent = gift() ? 'For promotional use only. Your donation supports Julie’s music.' : (ids.length === 1 ? songs[ids[0]].title + (songs[ids[0]].has ? ' come to ' : ' is ') : 'Your bag comes to ') + usd(sum(ids)) + '. Pay that, or more.';
    var many = ids.length > 1, art = pay.querySelector('.st-cover'); pay.classList.toggle('is-many', many); if (!many) { art.src = songs[ids[0]].cover; art.alt = songs[ids[0]].title + ' cover'; } step(true); amounts(); setMore(gift() && ids.length === 1 ? 300 - sum(ids) : 0);
    agree.checked = false; agreeRow.hidden = !needsLicense(); agreeLinks(); agreeSay.textContent = '';
    if (!pay.open) { back = document.activeElement; pay.show(); behind(true); }
    pay.scrollTop = 0; give.querySelector('h3').focus({ preventScroll: true });
    stripeJs().catch(function () {}); // ready by the time they continue
  }
  function step(first) { give.hidden = !first; change.hidden = first; pay.classList.toggle('is-giving', first); }
  var agree = give.elements.agree, agreeRow = give.querySelector('.st-agree'), agreeSay = give.querySelector('.st-agree__say');
  agree.addEventListener('change', function () { agreeSay.textContent = ''; agree.removeAttribute('aria-invalid'); });
  function agreeLinks() { // names the license, or both when the bag holds a beat and a pack
    var span = agreeRow.querySelector('span'), seen = []; span.textContent = 'I agree to the ';
    chosen.forEach(function (id) {
      var l = songs[id].license; if (!l || seen.indexOf(l[1]) > -1) return;
      var a = document.createElement('a'); a.href = l[1]; a.target = '_blank'; a.rel = 'noopener'; a.textContent = l[0];
      if (seen.length) span.append(' and '); span.append(a); seen.push(l[1]);
    });
  }
  function agreed() {
    if (!needsLicense() || agree.checked) return true;
    agreeSay.textContent = 'Please agree to the license first.'; agree.setAttribute('aria-invalid', 'true'); agree.focus(); return false;
  }
  var letter = give.elements.note, left = give.querySelector('.st-card__left');
  letter.addEventListener('input', function () { var n = 240 - letter.value.length; left.textContent = n < 60 ? n + ' left' : ''; });
  function typed() { var v = sumBox.value.replace(/[$,\s]/g, ''); return /^\d+(\.\d{0,2})?$/.test(v) ? Math.round(Number(v) * 100) : NaN; }
  sumBox.addEventListener('input', function () { var c = typed(); setMore(c >= sum(chosen) ? c - sum(chosen) : 0, true); });
  function settle() { // an amount below the price, or above the most we take, goes back to the nearest one allowed
    var c = typed(), base = sum(chosen), ok = c >= base && c - base <= MOST;
    setMore(ok || c > base + MOST ? c - base : 0);
    if (!ok) give.querySelector('.st-give__say').textContent = c - base > MOST ? 'The most you can add is ' + usd(MOST) : gift() ? 'Donations start at ' + usd(base) : 'The price starts at ' + usd(base);
    return ok;
  }
  sumBox.addEventListener('change', settle);
  sumBox.addEventListener('focus', function () { sumBox.select(); });
  give.addEventListener('submit', function (e) { e.preventDefault(); if (settle() && agreed()) checkout(chosen, more, give.elements.note.value.trim()); });
  change.addEventListener('click', function () { turn++; clean(); status.textContent = ''; step(true); give.querySelector('h3').focus(); });

  function checkout(ids, extra, note) {
    var mine = ++turn;
    clean(); step(false);
    status.textContent = 'Opening secure checkout.';
    pay.scrollTop = 0; change.focus({ preventScroll: true });
    var sale = items(ids); sale.value += extra / 100; report('begin_checkout', sale);
    post({ items: ids, more: extra, note: note || undefined, agree: needsLicense() ? true : undefined })
      .then(function (r) {
        if (mine !== turn) return;
        if (r.code === 503) return problem('The store opens soon.', ids);
        if (!r.ok) return problem(r.j.error || 'Checkout did not open. Please try again.', ids);
        return stripeJs().then(function () { return window.Stripe(r.j.key).createEmbeddedCheckoutPage({ fetchClientSecret: function () { return Promise.resolve(r.j.clientSecret); } }); }).then(function (f) {
          if (mine !== turn) { f.destroy(); return; }
          form = f; status.textContent = ''; f.mount('#stForm');
        });
      })
      .catch(function () { if (mine === turn) problem('Checkout did not open. Check your connection and try again.', ids); });
  }
  pay.addEventListener('close', function () { turn++; clean(); behind(false); if (back) back.focus(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pay.open) pay.close(); });
  pay.querySelector('.st-close').addEventListener('click', function () { pay.close(); });

  // The free pack, sent by email
  var free = document.getElementById('stFree'), say = free && free.querySelector('.st-free__say'), busy = false;
  if (free) free.addEventListener('submit', function (e) {
    e.preventDefault(); if (busy) return;
    var mail = free.elements.email;
    if (!mail.value.trim() || !mail.checkValidity()) { say.textContent = 'Please check your email address.'; mail.setAttribute('aria-invalid', 'true'); mail.focus(); return; }
    mail.removeAttribute('aria-invalid'); busy = true; say.textContent = 'Sending.';
    post({ free: mail.value.trim(), news: free.elements.news.checked, website: free.elements.website.value }).then(function (r) {
      if (r.ok) { say.textContent = 'Sent. Look for an email from Julie in the next few minutes, and check your spam folder too.'; report('free_sampler', {}); free.classList.add('is-sent'); return; }
      say.textContent = r.code === 503 ? 'The store opens soon.' : r.j.error || 'That did not work. Please try again.';
    }).catch(function () { say.textContent = 'That did not work. Check your connection and try again.'; }).then(function () { busy = false; });
  });

  // Share: the phone's own share sheet, or a short menu on a computer
  var menu = document.createElement('div'), from = null; menu.className = 'st-menu'; menu.hidden = true; menu.setAttribute('role', 'group');
  function shut(focus) { if (menu.hidden) return; menu.hidden = true; from.setAttribute('aria-expanded', 'false'); if (focus) from.focus(); }
  function shared(how, b) { report('share', { method: how, content_type: 'music', item_id: b.dataset.share }); }
  function copy(b, link) {
    function ok() { b.lastChild.textContent = 'Link copied'; setTimeout(function () { b.lastChild.textContent = 'Share'; }, 2000); shared('copy_link', b); }
    if (navigator.clipboard) navigator.clipboard.writeText(link).then(ok, function () { window.prompt('Copy this link:', link); }); else window.prompt('Copy this link:', link);
  }
  document.querySelectorAll('.st-share').forEach(function (b) {
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var link = location.origin + b.dataset.share, text = b.dataset.name + ' by Julie Schatz', u = encodeURIComponent(link), t = encodeURIComponent(text);
      if (navigator.share && matchMedia('(pointer:coarse)').matches) { navigator.share({ title: text, url: link }).then(function () { shared('native_share', b); }).catch(function () {}); return; }
      if (from === b && !menu.hidden) { shut(true); return; }
      shut(); from = b; menu.textContent = ''; menu.setAttribute('aria-label', 'Share ' + b.dataset.name);
      var c = document.createElement('button'); c.type = 'button'; c.textContent = 'Copy link'; c.addEventListener('click', function () { shut(true); copy(b, link); }); menu.append(c);
      [['Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + u], ['X', 'https://x.com/intent/post?text=' + t + '&url=' + u], ['WhatsApp', 'https://wa.me/?text=' + t + '%20' + u], ['Email', 'mailto:?subject=' + t + '&body=' + u]].forEach(function (s) {
        var a = document.createElement('a'); a.href = s[1]; a.textContent = s[0]; if (s[0] !== 'Email') { a.target = '_blank'; a.rel = 'noopener'; }
        a.addEventListener('click', function () { shared(s[0].toLowerCase(), b); shut(); }); menu.append(a);
      });
      b.parentNode.append(menu); menu.hidden = false; b.setAttribute('aria-expanded', 'true'); c.focus({ preventScroll: true });
    });
  });
  document.addEventListener('click', function (e) { if (!menu.contains(e.target)) shut(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(true); });

  paint();
  // A "Buy now" button elsewhere on the site links here with ?buy=get-up
  var want = new URLSearchParams(location.search).get('buy');
  if (want && Object.prototype.hasOwnProperty.call(songs, want)) { history.replaceState(null, '', location.pathname); choose([want]); }
})();
