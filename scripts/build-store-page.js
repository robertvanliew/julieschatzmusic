// Writes store.html (/store/) and store-thank-you.html (/store/thank-you/).
// Songs and prices come from lib/store.js; the menu and footer come from get-up.html.
// Run after changing a song or a price: node scripts/build-store-page.js
'use strict';
const fs = require('fs'), path = require('path');
const { SONGS, SITE } = require('../lib/store.js');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8').split('\r\n').join('\n');
const shell = read('get-up.html'), home = read('index.html');
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const usd = c => '$' + (c % 100 ? (c / 100).toFixed(2) : c / 100);
const between = (t, a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i + a.length); if (i < 0 || j < 0) throw Error('missing ' + a); return t.slice(i + a.length, j); };

const ABOUT = {
  'get-up': { apple: '6836767202', line: 'The new single. Julie and DJ DX wrote it together and share the vocal, singing soul over a deep house groove.', tag: 'Soul house, 2026', alt: 'Get Up cover art: a blue painted New York skyline under a burst of orange and gold' },
  'wait-for-me': { apple: '1800388925', tag: 'Single, 2025', alt: 'Wait For Me cover art: a figure walking a sunlit path through dark woods' },
  'beyond-your-mind': { apple: '1793706674', tag: 'UK garage, 2025', alt: 'Beyond Your Mind cover art: a trumpet lying on a wet concrete floor' },
  'buzz-in-london': { apple: '1784185762', tag: 'Single, 2024', alt: 'Buzz in London cover art: a red Underground train rushing into a tiled station' },
};
const track = id => { const t = between(home, 'data-apple-id="' + id + '"', '</li>'); return { preview: between(t, 'data-preview="', '"'), length: between(t, 'data-length="', '"') }; };
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="st-i-play" d="M8 5v14l11-7z"/><path class="st-i-pause" d="M7 5h3.500v14H7zm6.500 0H17v14h-3.500z"/></svg>'.split('.500').join('.5');
const buttons = (id, s) => `<div class="st-actions">
            <button type="button" class="st-btn st-btn--main" data-buy="${id}">Buy now, ${usd(s.price)}</button>
            <button type="button" class="st-btn" data-bag="${id}" aria-pressed="false">Add to bag</button>
          </div>`;
const play = (id, s, t) => `<button type="button" class="st-play" data-preview="${t.preview}" data-name="${esc(s.title)}" aria-label="Play a preview of ${esc(s.title)}">${PLAY}</button>`;

const ids = Object.keys(SONGS), lead = ids[0], L = SONGS[lead], LT = track(ABOUT[lead].apple);
const card = id => { const s = SONGS[id], a = ABOUT[id], t = track(a.apple); return `
        <li class="st-song">
          <div class="st-art"><img src="${s.cover}" alt="${esc(a.alt)}" width="640" height="640" loading="lazy" decoding="async">${play(id, s, t)}</div>
          <h3>${esc(s.title)}</h3>
          <p class="st-meta">${a.tag}, ${t.length}</p>
          ${buttons(id, s)}
        </li>`; };
const ELSE = [
  ['Sexy And You Know It', 'sexy-and-you-know-it', '1790408268?i=1790408379', 'sexy-and-you-know-it-block-crown-mike-ferullo-remix'],
  ['I Can Feel It (In the Air Tonight)', 'i-can-feel-it', '1752911711?i=1752911713', 'i-can-feel-it-in-the-air-tonight'],
  ['Find Me', 'find-me-another-life', '1723842014?i=1723842109', 'find-me'],
  ['Another Life', 'find-me-another-life', '1723842014?i=1723842115', 'another-life'],
  ['11:11', 'eleven-eleven', '1732253784?i=1732253785', '11-11'],
];
const PACKS = [
  ['Live Violin Samples and Layered Strings', 'neyOH', 'live-violin-layered-strings', '$29.99'],
  ['Live Violin and Piano Samples', 'xlnQR', 'live-violin-piano-samples', '$29.99'],
  ['Pop RnB Vocal Hooks', 'jiJx9', 'pop-rnb-vocal-hooks', '$29.99'],
  ['All 9 Packs Bundle', 'PK6Cm', 'all-9-packs-bundle', '$49.99'],
];
const beats = read('beats.html');
PACKS.forEach(p => { const c = between(beats, 'class="pack-cover" href="/sample-pack/' + p[2] + '/"', '</article>'); if (!c.includes('>' + p[3] + '<') || !c.includes(p[1] + '.webp')) throw Error('pack changed: ' + p[0]); });

const main = `<main class="region-main store" id="store">
    <header class="st-head">
      <h1>Julie’s store</h1>
      <p class="st-lede">Music by Julie Schatz, sold by Julie Schatz. Buy a song here, download it right away and keep it for good.</p>
    </header>

    <section class="st-lead" aria-labelledby="st-lead-title">
      <div class="st-art"><img src="${L.cover}" srcset="/assets/releases/get-up-640.webp 640w, /assets/releases/get-up-1280.webp 1280w" sizes="(min-width:901px) 560px, 92vw" alt="${esc(ABOUT[lead].alt)}" width="1280" height="1280" fetchpriority="high" decoding="async">${play(lead, L, LT)}</div>
      <div class="st-lead__text">
        <h2 id="st-lead-title">${esc(L.title)}</h2>
        <p class="st-meta">${ABOUT[lead].tag}, ${LT.length}</p>
        <p>${ABOUT[lead].line}</p>
        ${buttons(lead, L)}
        <a class="st-link" href="/get-up/">About the song</a>
      </div>
    </section>

    <section aria-labelledby="st-songs">
      <h2 id="st-songs">More songs</h2>
      <ul class="st-grid">${ids.slice(1).map(card).join('')}
      </ul>
    </section>

    <section aria-labelledby="st-packs">
      <div class="st-row"><h2 id="st-packs">Sample packs for producers</h2><a class="st-link" href="/sample-pack-store/">See all the packs</a></div>
      <ul class="st-grid st-grid--packs">${PACKS.map(p => `
        <li><a href="/sample-pack/${p[2]}/"><img src="/assets/beats/covers/${p[1]}.webp" alt="" width="1024" height="1024" loading="lazy" decoding="async"><strong>${p[0]}</strong><span>${p[3]}</span></a></li>`).join('')}
      </ul>
    </section>

    <section aria-labelledby="st-else">
      <h2 id="st-else">Also out, on iTunes</h2>
      <ul class="st-else">${ELSE.map(e => `
        <li><img src="/assets/releases/covers/${e[1]}-320.webp" alt="" width="320" height="320" loading="lazy" decoding="async"><span>${e[0]}</span><a class="st-link" href="https://music.apple.com/us/album/${e[3]}/${e[2]}&amp;app=itunes" target="_blank" rel="noopener" aria-label="Buy ${esc(e[0])} on iTunes">Buy on iTunes</a></li>`).join('')}
      </ul>
    </section>

    <section aria-labelledby="st-how">
      <h2 id="st-how">Good to know</h2>
      <dl class="st-facts">
        <div><dt>What you get</dt><dd>A music file to keep, for your own listening. It plays on any phone or computer.</dd></div>
        <div><dt>How it arrives</dt><dd>On the page right after you pay, and by email.</dd></div>
        <div><dt>If something goes wrong</dt><dd>Write to <a href="mailto:bookings@julieschatzmusic.com">bookings@julieschatzmusic.com</a> and Julie will put it right.</dd></div>
      </dl>
    </section>
  </main>

  <div class="st-bag" id="stBag" data-bottom-bar role="region" aria-label="Your bag" hidden><p aria-live="polite"></p><button type="button" class="st-clear">Empty bag</button><button type="button" class="st-btn st-btn--main">Check out</button></div>
  <dialog class="st-pay" id="stPay" aria-labelledby="st-pay-title">
    <div class="st-pay__order"><img src="/assets/email/logo-ivory.png" alt="Julie Schatz Music" width="150"><h2 id="st-pay-title">Your order</h2><ul></ul><p class="st-total"></p></div>
    <div class="st-pay__form"><p class="st-status" role="status"></p><div id="stForm"></div></div>
    <button type="button" class="st-close" aria-label="Close checkout"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
  </dialog>
  <script type="application/json" id="stSongs">${JSON.stringify(Object.fromEntries(ids.map(id => [id, { title: SONGS[id].title, price: SONGS[id].price, cover: SONGS[id].cover, itunes: between(between(home, 'data-apple-id="' + ABOUT[id].apple + '"', '</li>'), 'class="track-buy" data-buy href="', '"').split('&amp;').join('&') }])))}</script>`;

const title = 'Buy Music by Julie Schatz | The Official Store', desc = 'Buy Get Up, Wait For Me, Beyond Your Mind and Buzz in London straight from Julie Schatz. Download right away and keep the files. Sample packs too.';
const ld = { '@context': 'https://schema.org', '@graph': [
  { '@type': 'CollectionPage', '@id': SITE + '/store/#page', url: SITE + '/store/', name: 'Julie’s store', description: desc, publisher: { '@id': SITE + '/#business' }, about: { '@id': SITE + '/#julie' },
    mainEntity: { '@type': 'ItemList', itemListElement: ids.map((id, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Product', name: SONGS[id].title + ' (digital download)', image: SITE + SONGS[id].cover, description: SONGS[id].title + ' by ' + SONGS[id].by + '. Music file to download and keep.', brand: { '@type': 'Brand', name: 'Julie Schatz' }, offers: { '@type': 'Offer', url: SITE + '/store/', price: (SONGS[id].price / 100).toFixed(2), priceCurrency: 'USD', availability: 'https://schema.org/InStock', seller: { '@id': SITE + '/#business' } } } })) } },
  { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Store', item: SITE + '/store/' }] } ] };

function page(o) {
  let t = shell;
  const swap = (a, b, v) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw Error('missing ' + a); t = t.slice(0, i) + v + t.slice(j); };
  swap('<link rel="preload" as="image"', '<meta name="viewport"', '');
  swap('<title>', '<link rel="icon" type="image/svg+xml"', o.head);
  swap('<script type="application/ld+json">', '</script>', '<script type="application/ld+json">\n' + JSON.stringify(o.ld || { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Your music' }, null, 2) + '\n');
  t = t.split('<link rel="stylesheet" href="/assets/css/get-up.css">\n').join('');
  t = t.split('<link rel="stylesheet" href="/assets/css/inner-page.css">').join('<link rel="stylesheet" href="/assets/css/inner-page.css">\n<link rel="stylesheet" href="/assets/css/store.css">');
  t = t.split('<li><a href="/sample-pack-store/">Store</a></li>').join('<li><a href="/store/">Store</a></li>');
  swap('<main class="region-main">', '\n\n  <footer', o.main);
  t = t.split('<script src="/assets/js/get-up.js" defer></script>').join('<script src="/assets/js/' + o.js + '" defer></script>');
  return o.after ? o.after(t) : t;
}
const meta = (robots) => `<title>${title}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="${robots}">
<link rel="canonical" href="${SITE}/store/">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}/store/">
<meta property="og:image" content="${SITE}/assets/releases/get-up.jpg">
<meta property="og:image:alt" content="Get Up cover art">
<meta property="og:site_name" content="Julie Schatz Music">
<meta name="twitter:card" content="summary_large_image">
`;
const write = (f, t) => { if (/—/.test(t.slice(t.indexOf('<main'), t.indexOf('</main>')))) throw Error('em dash in ' + f); fs.writeFileSync(path.join(root, f), t); console.log(f, Math.round(t.length / 1024) + ' KB'); };
write('store.html', page({ head: meta('index, follow, max-image-preview:large'), ld, main, js: 'store.js' }));

// The thank-you address holds the buyer's private order number, so this page loads no
// analytics, ad or chat scripts that could pass the address on to anyone else.
write('store-thank-you.html', page({
  head: '<title>Your music | Julie Schatz</title>\n<meta name="robots" content="noindex, nofollow">\n<meta name="referrer" content="no-referrer">\n', js: 'store-thank-you.js',
  main: `<main class="region-main store" id="thanks">
    <header class="st-head">
      <h1>Thank you</h1>
      <p class="st-lede" id="tyLine" role="status">Getting your music ready.</p>
    </header>
    <ul class="ty-list" id="tyList"></ul>
    <p class="ty-note" id="tyNote" hidden>You also have an email with a link back to this page. It works for 30 days, so save your files.</p>
    <p><a class="st-link" href="/store/">Back to the store</a></p>
    <noscript><p>Please turn on JavaScript to see your downloads, or use the link in your email.</p></noscript>
  </main>`,
  after: t => {
    t = t.replace(/<!-- Google tag[\s\S]*?<\/script>\s*<script>[\s\S]*?<\/script>/, '').replace(/<!-- Meta Pixel Code -->[\s\S]*?<!-- End Meta Pixel Code -->/, '')
      .replace(/<script[^>]*plausible[\s\S]*?<\/script>\s*/g, '').replace(/<script>window\.plausible[\s\S]*?<\/script>\s*/g, '')
      .replace(/<script src="\/assets\/js\/(meta-conversions|lead-tracking|global-inquire-cta)\.js" defer><\/script>\s*/g, '');
    if (/googletagmanager|fbevents|facebook\.com\/tr|plausible|lead-tracking|global-inquire/.test(t)) throw Error('tracking left on the thank-you page');
    return t;
  },
}));
