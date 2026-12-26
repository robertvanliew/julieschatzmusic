// Writes store.html (/store/) and store-thank-you.html (/store/thank-you/).
// Songs and prices come from lib/store.js; the menu and footer come from get-up.html.
// Run after changing a song or a price: node scripts/build-store-page.js
'use strict';
const fs = require('fs'), path = require('path');
const { ITEMS, SITE, LICENSE_LINE, licensed, forSale } = require('../lib/store.js');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8').split('\r\n').join('\n');
const shell = read('get-up.html'), home = read('index.html');
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const usd = c => '$' + (c % 100 ? (c / 100).toFixed(2) : c / 100);
const between = (t, a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i + a.length); if (i < 0 || j < 0) throw Error('missing ' + a); return t.slice(i + a.length, j); };

const ABOUT = {
  'get-up': { apple: '6836767202', out: '2026-12-18', style: 'Soul house', key: 'A♭ major / F minor', wrote: 'Julie Schatz and DJ DX', line: 'The new single. Julie and DJ DX wrote it together and share the vocal, singing soul over a deep house groove.', tag: 'Soul house, 2026', alt: 'Get Up cover art: a blue painted New York skyline under a burst of orange and gold' },
  'wait-for-me': { apple: '1800388925', out: '2025-03-14', tag: 'Single, 2025', alt: 'Wait For Me cover art: a figure walking a sunlit path through dark woods' },
  'beyond-your-mind': { apple: '1793706674', out: '2025-02-07', style: 'UK garage', tag: 'UK garage, 2025', alt: 'Beyond Your Mind cover art: a trumpet lying on a wet concrete floor' },
  'buzz-in-london': { apple: '1784185762', out: '2024-12-20', style: 'House', tag: 'Single, 2024', alt: 'Buzz in London cover art: a red Underground train rushing into a tiled station' },
  // Only sold here. The preview is ours: assets/beats/previews/<id>.mp3
  'every-time': { length: '3:19', tag: 'Julie Schatz', alt: 'Every Time cover art: a red evening sky over a dark lake and forest', art: 'Twilight in the Wilderness, Frederic Edwin Church, 1860. The Cleveland Museum of Art' },
  'every-time-you-call-my-name': { length: '2:16', tag: 'Julie Schatz', alt: 'Every Time You Call My Name cover art: a figure in white standing at a moonlit window', art: 'The Girl by the Window, Edvard Munch, 1893. The Art Institute of Chicago' },
  'just-wanna-love-you': { length: '3:27', tag: 'Julie Schatz', alt: 'Just Wanna Love You cover art: a pink rose and small flowers against black', art: 'Flowers in a Vase, Simon Verelst, about 1669. The Cleveland Museum of Art' },
  // Tempo and key come from Julie's file names.
  'i-can-feel-it': { length: '3:35', out: '2024-06-28', style: 'House', tempo: '118 BPM', key: 'D minor', tag: 'House, 2024', alt: 'I Can Feel It cover art' },
  // Remixes, for promotional use only, downloaded with a donation
  'always-on-time': { length: '4:15', tempo: '109 BPM', key: 'A minor', tag: 'Remake', alt: 'Always on Time cover art: a steam locomotive seen from the side', art: 'Locomotive, John Stuart, about the 1880s. The Cleveland Museum of Art' },
  'folded': { length: '2:36', tag: 'Remix', alt: 'Folded cover art: blue irises on a gold folding screen', art: 'Irises, Watanabe Shikō, 1700s. The Cleveland Museum of Art' },
  'in-a-sentimental-mood': { length: '2:54', tag: 'Remix', alt: 'In a Sentimental Mood cover art: the Venice waterfront by moonlight', art: 'Venice: Saint Mark’s Looking toward San Giorgio Maggiore, in Moonlight, Carlo Naya, about 1870. The Cleveland Museum of Art' },
  'losing-control-naima': { length: '2:37', tag: 'Remix', alt: 'Losing Control / Naima cover art: a volcano glowing red at night', art: 'Mount Vesuvius at Midnight, Albert Bierstadt, 1868. The Cleveland Museum of Art' },
  'snooze': { length: '1:50', tag: 'Remix', alt: 'Snooze cover art: a small sailing boat drifting under clouds of color', art: 'Flower Clouds, Odilon Redon, about 1903. The Art Institute of Chicago' },
  // Beats
  'conquer-beat': { length: '2:04', style: 'Trap, dark and epic', tempo: '87 BPM', key: 'C minor', tag: 'Trap, 87 BPM', alt: 'Conquer cover art: a dark steel armor helmet', art: 'Cuirassier’s Armor: Helmet, about 1600 to 1620. The Cleveland Museum of Art' },
  'galaxy-beat': { length: '3:18', style: 'Dark cinematic hip hop, trap', tempo: '86 BPM', key: 'A minor', tag: 'Cinematic hip hop, 86 BPM', alt: 'Galaxy cover art: orange cliffs of gas under blue stars', art: 'Cosmic Cliffs in the Carina Nebula, James Webb Space Telescope, 2022. NASA, ESA, CSA and STScI' },
  'fighting-chance-beat': { length: '2:57', style: 'Dark East Coast hip hop', tempo: '88 BPM', key: 'E♭ minor', tag: 'East Coast hip hop, 88 BPM', alt: 'Fighting Chance cover art: two boxers locked together in the ring', art: 'Stag at Sharkey’s, George Bellows, 1909. The Cleveland Museum of Art' },
  'highest-heights-beat': { length: '2:08', style: 'Hip hop, energetic and confident', tempo: '82 BPM', key: 'C minor', tag: 'Hip hop, 82 BPM', alt: 'Highest Heights cover art: light breaking over a mountain valley', art: 'Mount Starr King, Yosemite, Albert Bierstadt, 1866. The Cleveland Museum of Art' },
  'trenches-beat': { length: '2:34', style: 'Trap and R&amp;B', tempo: '118 BPM', key: 'A♭ minor', tag: 'Trap and R&amp;B, 118 BPM', alt: 'Trenches cover art: a lamplit street after rain at night', art: 'Kagurazaka Street after a Night Rain, Yoshida Hiroshi. The Cleveland Museum of Art' },
};
// Release dates and lengths are the ones on Apple Music. Only add a fact here once it is confirmed.
const day = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const details = (id, t) => { const s = ITEMS[id], a = ABOUT[id], rows = [['Artists', s.type === 'beat' ? 'Julie Schatz' : s.by], ['Written by', a.wrote], ['Released', a.out && day(a.out)], ['Style', a.style], ['Tempo', a.tempo], ['Key', a.key], ['Length', t.length], ['Donation', s.gift && 'You choose, from ' + usd(s.price)], ['Sold', a.out || s.gift || s.type === 'beat' ? '' : 'Only in this store'], ['Use', s.type === 'beat' ? 'Yours to build a song on and release' : s.gift ? 'Promotional use only' : 'For your own listening'], ['Cover art', a.art]].filter(r => r[1]);
  if (!s.by.includes(',')) rows[0][0] = 'Artist';
  return `<details class="st-info"><summary aria-label="Details for ${esc(s.title)}">${s.type === 'beat' ? 'Beat' : 'Song'} details</summary><dl>${rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl></details>`; };
const track = id => { const own = Object.keys(ABOUT).find(k => k === id); if (own) return { preview: '/assets/beats/previews/' + own + '.mp3', length: ABOUT[own].length }; const t = between(home, 'data-apple-id="' + id + '"', '</li>'); return { preview: between(t, 'data-preview="', '"'), length: between(t, 'data-length="', '"') }; };
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="st-i-play" d="M8 5v14l11-7z"/><path class="st-i-pause" d="M7 5h3.500v14H7zm6.500 0H17v14h-3.500z"/></svg>'.split('.500').join('.5');
const buttons = (id, s) => `<div class="st-actions">
            <button type="button" class="st-btn st-btn--main" data-buy="${id}">${s.gift ? 'Donate and download' : 'Buy now, ' + usd(s.price)}</button>
            <button type="button" class="st-btn" data-bag="${id}" aria-pressed="false">Add to bag</button>
          </div>${licensed(id) ? `
          <p class="st-terms">${LICENSE_LINE} <a href="/sample-pack-license/">Read the license</a></p>` : ''}`;
// The samples in each pack preview, six seconds each, in order. Names come from Julie's file names.
const HEARD = {
  'live-violin-layered-strings': ['Dark Epic Violin, 143 BPM, E♭ minor', 'Legato String Layers, 136 BPM, B♭ major', 'Lush Epic Strings, 90 BPM, D minor', 'String Section, 86 BPM, A minor', 'String Section, 92 BPM, F minor'],
  'live-yamaha-piano': ['Bright Top Piano Melody, 74 BPM, B minor', 'Jazzy Thoughtful Piano Chords, 124 BPM, E minor', 'Live Mellow Piano Flutters, 100 BPM, C minor', 'Piano Flutters, 146 BPM, B minor', 'Sweet Rhythmic Piano, 120 BPM, A minor'],
  'pop-rnb-vocal-hooks': ['Waiting, 104 BPM, C minor', 'I Know, 120 BPM, E♭ minor', 'Lost, 126 BPM, A minor', 'If Love Is Blind, 136 BPM, G minor', 'Need U to Know, 85 BPM, D♭'],
  'pad-synth-lead-melodies': ['Ambient Guitar Pad, 110 BPM, A minor', 'Dramatic Piano Chords, 82 BPM, C♯ minor', 'Jazz Piano Chords, 76 BPM, A♭ major', 'Pop RnB Soft Keys, 126 BPM, A minor', 'Soft Hopeful Keys Pad, 90 BPM, D minor'],
  'layered-melodies-resampling': ['Layered Ambient Guitar, 110 BPM, A minor', 'Lush Strings, Keys and Guitar, 86 BPM, G minor', 'Piano and Violin Live Layers, 136 BPM, B♭ major', 'Piano, Vox, Strings and Guitar, 86 BPM, D minor', 'Soulful Layered Vox and Violin, 89 BPM, C minor'],
  'keys-organ-samples': ['Airy Delayed Piano, 96 BPM, E♭ major', 'Celestial Keys, 90 BPM, B♭ minor', 'Funk Jazz Keys, 86 BPM, B minor', 'Pumping E-Piano, 118 BPM, C minor', 'Soulful Organ, 82 BPM, B♭ minor'],
  'bass-808-lines': ['Dance Party Bass, 122 BPM, E♭ minor', 'Energetic 808, 126 BPM, B♭ minor', 'Funky Dark Bass, 92 BPM, F♯ minor', 'Jazzy Soul Bass, 84 BPM, E♭ minor', 'Punchy Soul Bass, 92 BPM, D minor'],
};
const WAVES = JSON.parse(read('scripts/store-waves.json'));
const play = (id, s, t) => `<button type="button" class="st-play" data-song="${id}" data-preview="${t.preview}" data-name="${esc(s.title)}" aria-label="Play a preview of ${esc(s.title)}">${PLAY}</button>`;

const of = type => Object.keys(ITEMS).filter(id => ITEMS[id].type === type);
const ids = of('song'), lead = ids[0], L = ITEMS[lead], LT = track(ABOUT[lead].apple);
const card = id => { const s = ITEMS[id], a = ABOUT[id], t = track(a.apple || id); return `
        <li class="st-song">
          <div class="st-art"><img src="${s.cover}" alt="${esc(a.alt)}" width="640" height="640" loading="lazy" decoding="async">${play(id, s, t)}</div>
          <h3>${esc(s.title)}</h3>
          <p class="st-meta">${a.tag}, ${t.length}</p>
          ${buttons(id, s)}
          ${details(id, t)}
        </li>`; };
const ELSE = [
  ['Sexy And You Know It', 'sexy-and-you-know-it', '1790408268?i=1790408379', 'sexy-and-you-know-it-block-crown-mike-ferullo-remix'],
  ['Find Me', 'find-me-another-life', '1723842014?i=1723842109', 'find-me'],
  ['Another Life', 'find-me-another-life', '1723842014?i=1723842115', 'another-life'],
  ['11:11', 'eleven-eleven', '1732253784?i=1732253785', '11-11'],
];
// Prices must match the pack pages, so the two never disagree.
const beats = read('beats.html');
[...of('pack'), ...of('bundle')].forEach(id => { const c = between(beats, 'class="pack-cover" href="/sample-pack/' + id + '/"', '</article>'); if (!c.includes('>' + usd(ITEMS[id].price) + '<') || !c.includes(ITEMS[id].cover)) throw Error('price or cover differs from the pack page: ' + id); });
const ALL = 'all-9-packs-bundle', B = ITEMS[ALL], apart = B.has.reduce((n, id) => n + ITEMS[id].price, 0);
const clip = id => fs.existsSync(path.join(root, 'assets/beats/previews', id + '.mp3')) ? play(id, ITEMS[id], { preview: '/assets/beats/previews/' + id + '.mp3' }) : '';
const pack = id => { const p = ITEMS[id]; return `
        <li class="st-song">
          <div class="st-art"><img src="${p.cover}" alt="${esc(p.title)} cover" width="1024" height="1024" loading="lazy" decoding="async">${clip(id)}</div>
          <h3>${p.title}</h3>
          <p class="st-meta">${p.by}</p>
          ${forSale(id) ? buttons(id, p) : `<div class="st-actions"><a class="st-btn" href="/sample-pack/${id}/">See the pack, ${usd(p.price)}</a></div>`}
        </li>`; };

const main = `<main class="region-main store" id="store">
    <header class="st-head">
      <h1>Julie’s store</h1>
      <p class="st-lede">Songs, beats and sample packs by Julie Schatz, sold by Julie Schatz. Download right away and keep them for good.</p>
    </header>

    <section class="st-lead" aria-labelledby="st-lead-title">
      <div class="st-art"><img src="${L.cover}" srcset="/assets/releases/get-up-640.webp 640w, /assets/releases/get-up-1280.webp 1280w" sizes="(min-width:901px) 560px, 92vw" alt="${esc(ABOUT[lead].alt)}" width="1280" height="1280" fetchpriority="high" decoding="async">${play(lead, L, LT)}</div>
      <div class="st-lead__text">
        <h2 id="st-lead-title">${esc(L.title)}</h2>
        <p class="st-meta">${ABOUT[lead].tag}, ${LT.length}</p>
        <p>${ABOUT[lead].line}</p>
        ${buttons(lead, L)}
        ${details(lead, LT)}
        <a class="st-link" href="/get-up/">About the song</a>
      </div>
    </section>

    <section aria-labelledby="st-songs">
      <h2 id="st-songs">More songs</h2>
      <ul class="st-grid">${ids.slice(1).filter(id => !ITEMS[id].gift).map(card).join('')}
      </ul>
    </section>

    <section aria-labelledby="st-remixes">
      <h2 id="st-remixes">Remixes</h2>
      <p class="st-note">Julie’s own remixes, shared for promotional use only. Choose your donation and the download is yours. Every donation supports her music. The original songs belong to their writers and owners.</p>
      <ul class="st-grid">${ids.filter(id => ITEMS[id].gift).map(card).join('')}
      </ul>
    </section>

    <section aria-labelledby="st-beats" id="beats">
      <h2 id="st-beats">Beats</h2>
      <p class="st-note">Finished instrumentals, ready for a vocal. Buy one, write your song on it and release it.</p>
      <ul class="st-grid">${of('beat').map(card).join('')}
      </ul>
    </section>

    <section aria-labelledby="st-packs" id="packs">
      <h2 id="st-packs">Sample packs for producers</h2>
      <p class="st-note">Live violin, piano and vocals recorded by Julie, plus keys, synths, bass and MIDI. ${LICENSE_LINE} The key and tempo are in the file names.</p>
      <div class="st-all">
        <div class="st-art"><img src="${B.cover}" alt="All nine sample packs cover" width="1024" height="1024" loading="lazy" decoding="async"></div>
        <div>
          <h3>${B.title}</h3>
          <p>Every pack below in one order for ${usd(B.price)}. Bought one by one they come to ${usd(apart)}, so you keep ${usd(apart - B.price)}.</p>
          ${buttons(ALL, B)}
        </div>
      </div>
      <ul class="st-grid">${[...of('pack'), ...of('bundle').filter(id => id !== ALL)].map(pack).join('')}
      </ul>
    </section>

    <section aria-labelledby="st-free" class="st-free" id="free">
      <div class="st-art"><img src="${ITEMS['free-sampler'].cover}" alt="Free sampler cover" width="1024" height="1536" loading="lazy" decoding="async"></div>
      <div>
        <h2 id="st-free">Try 17 samples free</h2>
        <p>A taste of the packs: piano, violin, vocals, synths and bass. Tell Julie where to send it.</p>
        <form id="stFree" novalidate>
          <label for="stFreeMail">Your email</label>
          <div class="st-free__row"><input id="stFreeMail" name="email" type="email" autocomplete="email" required><button class="st-btn st-btn--main">Send it to me</button></div>
          <input class="st-trap" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <label class="st-check"><input type="checkbox" name="news"> Email me when Julie releases new music or packs too</label>
          <p class="st-terms">By downloading you agree to the <a href="/sample-pack-license/">license</a>.</p>
          <p class="st-free__say" role="status"></p>
        </form>
      </div>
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
        <div><dt>What you get</dt><dd>Songs are music files to keep, for your own listening. Please do not upload, resell or release them. Beats are music files to build your own song on. Sample packs are ZIP files to open on a computer and use in your own productions.</dd></div>
        <div><dt>Using a beat</dt><dd>You can release and sell the song you make with it on your own or with an independent label. A major label release needs Julie’s clearance first. Julie still owns the beat, and she may sell it to other people too. Please do not resell or upload the beat by itself.</dd></div>
        <div><dt>Remixes</dt><dd>For promotional use and your own listening only. Please do not sell them, upload them or use them in ads or videos. Your donation supports Julie. It gives you no rights to the original song, and it is not tax-deductible.</dd></div>
        <div><dt>Giving more</dt><dd>The listed price is always enough. If you would like to give more, you can choose the amount before you pay.</dd></div>
        <div><dt>How it arrives</dt><dd>On the page right after you pay, and by email.</dd></div>
        <div><dt>If something goes wrong</dt><dd>Write to <a href="mailto:bookings@julieschatzmusic.com">bookings@julieschatzmusic.com</a> and Julie will put it right.</dd></div>
      </dl>
    </section>
  </main>

  <div class="st-bag" id="stBag" data-bottom-bar role="region" aria-label="Your bag" hidden><p aria-live="polite"></p><button type="button" class="st-save" hidden></button><button type="button" class="st-clear">Empty bag</button><button type="button" class="st-btn st-btn--main">Check out</button></div>
  <dialog class="st-pay" id="stPay" aria-labelledby="st-pay-title">
    <div class="st-pay__order"><img src="/assets/email/logo-ivory.png" alt="Julie Schatz Music" width="150"><img class="st-cover" alt="" width="640" height="640"><h2 id="st-pay-title">Your order</h2><ul></ul><p class="st-total"></p><button type="button" class="st-change" hidden>Change the amount</button></div>
    <form class="st-give" id="stGive" novalidate hidden>
      <h3 tabindex="-1">Choose what you pay</h3>
      <p class="st-give__lead"></p>
      <label class="st-give__sum"><span class="st-give__name">Amount in US dollars</span><span aria-hidden="true">$</span><input name="sum" type="text" inputmode="decimal" autocomplete="off" maxlength="7"></label>
      <p class="st-give__say" role="status"></p>
      <div class="st-quick" role="group" aria-label="Quick amounts"></div>
      <details class="st-give__note"><summary>Write Julie a note</summary><div class="st-card"><label for="stNote">Dear Julie,</label><textarea id="stNote" name="note" maxlength="240" rows="3" aria-label="Your note to Julie"></textarea><span class="st-card__left" aria-live="polite"></span></div></details>
      <label class="st-agree" hidden><input type="checkbox" name="agree"><span>I agree to the <a href="/sample-pack-license/" target="_blank" rel="noopener">license</a></span></label>
      <p class="st-agree__say" role="alert"></p>
      <button class="st-btn st-btn--main st-give__go">Continue</button>
    </form>
    <div class="st-pay__form"><p class="st-status" role="status"></p><div id="stForm"></div></div>
    <button type="button" class="st-close" aria-label="Close checkout"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
  </dialog>
  <script type="application/json" id="stWaves">${JSON.stringify(Object.fromEntries(Object.keys(WAVES).map(id => [id, { ...WAVES[id], heard: HEARD[id] }])))}</script>
  <script type="application/json" id="stSongs">${JSON.stringify(Object.fromEntries(Object.keys(ITEMS).filter(forSale).map(id => { const s = ITEMS[id]; return [id, { title: s.title, price: s.price, cover: s.cover, has: s.has, gift: s.gift, license: licensed(id) || undefined, other: ABOUT[id] && !ABOUT[id].apple ? ['Write to Julie', 'mailto:bookings@julieschatzmusic.com'] : s.type === 'song' ? ['Buy ' + s.title + ' on iTunes', between(between(home, 'data-apple-id="' + ABOUT[id].apple + '"', '</li>'), 'class="track-buy" data-buy href="', '"').split('&amp;').join('&')] : ['See ' + s.title, '/sample-pack/' + id + '/'] }]; })))}</script>`;

const title = 'Julie Schatz Store | Songs and Sample Packs', desc = 'Buy songs, beats and sample packs straight from Julie Schatz: live violin, piano, vocals, keys and bass. Hear them first, download right away.';
const ld = { '@context': 'https://schema.org', '@graph': [
  { '@type': 'CollectionPage', '@id': SITE + '/store/#page', url: SITE + '/store/', name: 'Julie’s store', description: desc, publisher: { '@id': SITE + '/#business' }, about: { '@id': SITE + '/#julie' },
    mainEntity: { '@type': 'ItemList', itemListElement: Object.keys(ITEMS).filter(id => forSale(id) && !ITEMS[id].gift).map((id, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Product', name: ITEMS[id].title + ' (digital download)', image: SITE + ITEMS[id].cover, description: ITEMS[id].title + (ITEMS[id].type === 'song' ? ' by ' + ITEMS[id].by + '. Music file to download and keep.' : ITEMS[id].type === 'beat' ? ', a beat by Julie Schatz. ' + ABOUT[id].tag.replace('&amp;', '&') + '. Music file to build your own song on.' : '. ' + ITEMS[id].by + ', by Julie Schatz. ' + LICENSE_LINE), brand: { '@type': 'Brand', name: 'Julie Schatz' }, offers: { '@type': 'Offer', url: SITE + (ABOUT[id] ? '/store/' : '/sample-pack/' + id + '/'), price: (ITEMS[id].price / 100).toFixed(2), priceCurrency: 'USD', availability: 'https://schema.org/InStock', seller: { '@id': SITE + '/#business' } } } })) } },
  ...[...ids, ...of('beat')].map(id => { const s = ITEMS[id], a = ABOUT[id], [m, c] = track(a.apple || id).length.split(':').map(Number); return { '@type': 'MusicRecording', '@id': SITE + '/store/#' + id, name: s.title, byArtist: s.by.replace('Beat by ', '').split(', ').map(n => n === 'Julie Schatz' ? { '@type': 'Person', '@id': SITE + '/#julie', name: n } : { '@type': n === 'Soul Shades' ? 'MusicGroup' : 'Person', name: n }), duration: 'PT' + m + 'M' + c + 'S', ...(a.out ? { datePublished: a.out } : {}), ...(a.style ? { genre: a.style.replace('&amp;', '&') } : {}), ...(a.key ? { recordingOf: { '@type': 'MusicComposition', name: s.title, musicalKey: a.key } } : {}), image: SITE + s.cover }; }),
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
  head: '<title>Your downloads | Julie Schatz</title>\n<meta name="robots" content="noindex, nofollow">\n<meta name="referrer" content="no-referrer">\n', js: 'store-thank-you.js',
  main: `<main class="region-main store" id="thanks">
    <header class="st-head">
      <h1>Thank you</h1>
      <p class="st-lede" id="tyLine" role="status">Getting your downloads ready.</p>
    </header>
    <ul class="ty-list" id="tyList"></ul>
    <p class="ty-note" id="tyNote" hidden>You also have an email with a link back to this page. It works for 30 days, so save your files.</p>
    <p class="ty-note" id="tyLicense" hidden>Your license: <a class="st-link" href="/assets/downloads/license.txt" download="license.txt">Download license.txt</a></p>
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

// The license page shows Julie's license.txt word for word.
const lic = read('assets/downloads/license.txt'), text = t => esc(t.replace(/\s*\n\s*/g, ' ')).replace(/</g, '&lt;');
const block = t => t.split(/\n\s*\n/).map(p => { const [lead, ...items] = p.split(/\n(?=- )|^(?=- )/); return (lead && !lead.startsWith('- ') ? '<p>' + text(lead) + '</p>' : (items.unshift(...(lead ? [lead] : [])), '')) + (items.length ? '<ul>' + items.map(i => '<li>' + text(i.replace(/^- /, '')) + '</li>').join('') + '</ul>' : ''); }).join('\n      ');
const bits = lic.replace(/={5,}/g, '\u0000').split('\u0000').map(t => t.trim()).filter(Boolean), [intro, ...secs] = bits[1].split(/\n(?=\d\. [A-Z])/);
const LD = 'The license for every Julie Schatz sample pack. ' + LICENSE_LINE;
write('sample-pack-license.html', page({ js: 'store-license.js',
  head: `<title>Sample Pack License | Julie Schatz</title>
<meta name="description" content="${LD}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${SITE}/sample-pack-license/">
<meta property="og:type" content="website">
<meta property="og:title" content="Sample Pack License | Julie Schatz">
<meta property="og:description" content="${LD}">
<meta property="og:url" content="${SITE}/sample-pack-license/">
<meta property="og:image" content="${SITE}/assets/releases/get-up.jpg">
<meta property="og:site_name" content="Julie Schatz Music">
`,
  ld: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Sample Pack License', url: SITE + '/sample-pack-license/', description: LD, publisher: { '@id': SITE + '/#business' } },
  main: `<main class="region-main store st-license">
    <header class="st-head">
      <h1>Sample Pack License</h1>
      <p class="st-lede">${LICENSE_LINE}</p>
    </header>
    <p>${text(intro)}</p>
    ${secs.map(t => { const [h, ...r] = t.split('\n'), n = h.replace(/^\d\. /, '').toLowerCase(); return `<section>
      <h2>${h.slice(0, 3)}${esc(n[0].toUpperCase() + n.slice(1))}</h2>
      ${block(r.join('\n').trim())}
    </section>`; }).join('\n    ')}
    <p style="margin-top:40px"><a class="st-link" href="/assets/downloads/license.txt" download="license.txt">Download license.txt</a></p>
    <p><a class="st-link" href="/store/#packs">Back to the packs</a></p>
  </main>`,
  after: t => t.replace('<script src="/assets/js/store-license.js" defer></script>', ''),
}).split('bookings@julieschatzmusic.com</p>').join('<a href="mailto:bookings@julieschatzmusic.com">bookings@julieschatzmusic.com</a></p>'));
