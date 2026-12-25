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
  function track(name, extra) { if (typeof gtag === 'function') gtag('event', name, extra); }
  function items(ids) { return { currency: 'USD', value: sum(ids) / 100, items: ids.map(function (id) { return { item_id: id, item_name: songs[id].title, price: songs[id].price / 100 }; }) }; }

  // Previews, one at a time
  var audio = new Audio(), on = null; audio.preload = 'none';
  function still() { if (on) { on.classList.remove('is-on'); on.setAttribute('aria-label', 'Play a preview of ' + on.dataset.name); on = null; } }
  document.querySelectorAll('.st-play').forEach(function (b) {
    b.addEventListener('click', function () {
      if (on === b) { audio.pause(); still(); return; }
      still(); on = b; b.classList.add('is-on'); b.setAttribute('aria-label', 'Pause the preview of ' + b.dataset.name);
      audio.src = b.dataset.preview;
      audio.play().catch(function (e) { if (e.name !== 'AbortError' && on === b) still(); });
    });
  });
  audio.addEventListener('ended', still);

  // Bag, remembered on this device
  try { bag = JSON.parse(localStorage.getItem('jsm-bag') || '[]').filter(function (id) { return Object.prototype.hasOwnProperty.call(songs, id); }); } catch (e) { bag = []; }
  function paint() {
    try { localStorage.setItem('jsm-bag', JSON.stringify(bag)); } catch (e) {}
    document.querySelectorAll('[data-bag]').forEach(function (b) {
      var is = bag.indexOf(b.dataset.bag) > -1;
      b.setAttribute('aria-pressed', String(is)); b.textContent = is ? 'In your bag' : 'Add to bag';
    });
    bagBar.hidden = !bag.length;
    document.body.style.paddingBottom = bag.length ? bagBar.offsetHeight + 'px' : '';
    dispatchEvent(new Event('resize')); // the floating Back button moves above the bar
    bagBar.querySelector('p').textContent = bag.length ? bag.length + (bag.length === 1 ? ' song, ' : ' songs, ') + usd(sum(bag)) : '';
  }
  document.querySelectorAll('[data-bag]').forEach(function (b) {
    b.addEventListener('click', function () {
      var id = b.dataset.bag, i = bag.indexOf(id);
      if (i > -1) bag.splice(i, 1); else { bag.push(id); track('add_to_cart', items([id])); }
      paint();
    });
  });
  bagBar.querySelector('.st-clear').addEventListener('click', function () { bag = []; paint(); });
  bagBar.querySelector('.st-btn').addEventListener('click', function () { checkout(bag.slice()); });
  document.querySelectorAll('[data-buy]').forEach(function (b) { b.addEventListener('click', function () { checkout([b.dataset.buy]); }); });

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
    if (ids.length === 1) { var a = document.createElement('a'); a.href = songs[ids[0]].itunes; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Buy ' + songs[ids[0]].title + ' on iTunes'; status.appendChild(a); }
  }
  function checkout(ids) {
    if (!ids.length) return;
    var mine = ++turn;
    audio.pause(); still(); clean();
    var list = pay.querySelector('ul'); list.textContent = '';
    ids.forEach(function (id) {
      var li = document.createElement('li'), img = new Image(56, 56), name = document.createElement('span'), cost = document.createElement('span');
      img.src = songs[id].cover; img.alt = ''; name.textContent = songs[id].title; cost.textContent = usd(songs[id].price);
      li.append(img, name, cost); list.appendChild(li);
    });
    pay.querySelector('.st-total').innerHTML = '<span>Total</span><span>' + usd(sum(ids)) + '</span>';
    status.textContent = 'Opening secure checkout.';
    if (!pay.open) { back = document.activeElement; pay.show(); behind(true); pay.querySelector('.st-close').focus(); }
    track('begin_checkout', items(ids));
    fetch('/api/store/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ songs: ids }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, code: r.status, j: j }; }); })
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

  paint();
  // A "Buy now" button elsewhere on the site links here with ?buy=get-up
  var want = new URLSearchParams(location.search).get('buy');
  if (want && Object.prototype.hasOwnProperty.call(songs, want)) { history.replaceState(null, '', location.pathname); checkout([want]); }
})();
