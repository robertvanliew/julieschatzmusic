// Adds a full, crawlable song list to the aisle and recessional finders.
//   walking-down-the-aisle-song-finder.html
//   recessional-song-finder.html
// The songs come from each quiz's own POOL, so the list and the quiz never
// disagree. Every song is rendered into the HTML and into ItemList JSON-LD.
// The "Julie plays it live" badge comes from assets/data/repertoire.json.
// Safe to re-run: everything it writes sits between SONG-LIST markers.
//   node scripts/build-finder-lists.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const SITE = 'https://julieschatzmusic.com';
const MODIFIED = '2026-12-17';   // change only with a real content update
const MODIFIED_TEXT = 'December 17, 2026';

const rep = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/repertoire.json'), 'utf8'));
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const LIVE = new Set(rep.songs.map(s => norm(s.title)));
const isLive = t => LIVE.has(norm(t));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const PAGES = {
  aisle: {
    file: 'walking-down-the-aisle-song-finder.html',
    slug: 'walking-down-the-aisle-song-finder',
    finder: 'walking-down-the-aisle',
    title: 'Walking Down the Aisle Songs: {N} Best + a 60-Second Finder',
    desc: '{N} walking down the aisle songs, from Canon in D to Perfect, grouped by style with a reason for each. Or take the 60-second quiz for three picks.',
    listName: 'Walking down the aisle songs',
    h2: 'All {N} walking down the aisle songs.',
    lede: 'Every song the quiz can pick, grouped by style. Each one works for the walk, and Julie can shorten or extend any of them to fit your aisle.',
    jump: 'Or browse all {N} aisle songs',
    groups: [
      { id: 'sacred', h3: 'Hymns and sacred music', intro: 'For a church or house of worship, or a ceremony with faith at its center.', test: t => t.includes('worship') },
      { id: 'classical', h3: 'Classical processionals', intro: 'The pieces guests expect to hear at a wedding, and for good reason.', test: t => t.includes('classical') },
      { id: 'cinematic', h3: 'Film scores and cinematic picks', intro: 'For a walk that should feel like the opening of a film.', test: t => t.includes('modern-classical') || (t.includes('cinematic') && !t.includes('pop-strings')) },
      { id: 'pop', h3: 'Pop songs arranged for strings', intro: 'The songs you already love, played as instrumentals so the melody fills the room without the lyrics competing.', test: t => t.includes('pop-strings') },
    ],
  },
  recessional: {
    file: 'recessional-song-finder.html',
    slug: 'recessional-song-finder',
    finder: 'recessional',
    title: 'Recessional Songs: {N} Best Wedding Exit Songs + Quiz',
    desc: '{N} recessional songs for the walk back up the aisle, from Mendelssohn to Stevie Wonder and Bruno Mars, grouped by style. Or take the 60-second quiz.',
    listName: 'Wedding recessional songs',
    h2: 'All {N} recessional songs.',
    lede: 'Every song the quiz can pick, grouped by style. Each one is built for the moment you are officially married and the room starts to cheer.',
    jump: 'Or browse all {N} recessional songs',
    groups: [
      { id: 'classical', h3: 'Classical recessional songs', intro: 'Traditional and triumphant. The right call for a church or a formal ballroom.', test: t => t.includes('classical') },
      { id: 'soul', h3: 'Motown and soul recessional songs', intro: 'Warm, joyful and known by every generation in the room.', test: t => t.includes('soul') },
      { id: 'dance', h3: 'Disco and dance-floor recessional songs', intro: 'For couples who want the walk out to start the party.', test: t => t.includes('dance') },
      { id: 'pop', h3: 'Pop and rock recessional songs', intro: 'Sing-along anthems and modern hits that land the second they start.', test: t => t.includes('pop') },
    ],
  },
};

const CSS = `
.song-list { max-width: 720px; margin: 80px auto 0; scroll-margin-top: 20px; }
.song-list > h2 { font-family: var(--serif-display); font-size: clamp(28px, 3.6vw, 40px); line-height: 1.15; letter-spacing: -0.01em; }
.song-list .list-lede { font-family: var(--serif-body); font-size: 19px; color: var(--ivory-soft); line-height: 1.5; margin: 10px 0 0; }
.song-list .list-updated { font-family: var(--sans); font-size: 13px; color: var(--ivory-faint); margin: 10px 0 0; }
.list-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; margin: 22px 0 0; }
.list-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.list-chip { padding: 8px 14px; border: 1px solid var(--hairline); border-radius: 999px; font-family: var(--sans); font-size: 13px; color: var(--ivory-soft); text-decoration: none; transition: border-color .15s, color .15s; }
.list-chip:hover, .list-chip:focus-visible { border-color: rgba(212,184,114,0.6); color: var(--ivory); }
.live-toggle { display: inline-flex; align-items: center; gap: 8px; font-family: var(--sans); font-size: 13px; color: var(--ivory-soft); cursor: pointer; padding: 8px 2px; }
.live-toggle input { accent-color: #d4b872; width: 16px; height: 16px; }
.song-group { margin-top: 48px; scroll-margin-top: 20px; }
.song-group h3 { font-family: var(--serif-display); font-weight: 400; font-size: clamp(23px, 3vw, 30px); line-height: 1.2; }
.song-group .group-intro { font-family: var(--serif-body); font-style: italic; font-size: 18px; color: var(--ivory-soft); margin: 6px 0 16px; line-height: 1.5; }
.song-rows { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--hairline); }
.song-row { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; gap: 4px 16px; align-items: start; padding: 18px 0; border-bottom: 1px solid var(--hairline); }
.song-row[hidden] { display: none; }
.song-row .n { font-family: var(--serif-body); font-size: 26px; line-height: 1; color: rgba(212,184,114,0.55); font-variant-numeric: lining-nums tabular-nums; padding-top: 2px; }
.song-row h4 { font-family: var(--serif-display); font-weight: 400; font-size: 21px; line-height: 1.25; overflow-wrap: break-word; }
.song-row .by { font-family: var(--serif-body); font-style: italic; font-size: 17px; color: var(--ivory-soft); margin-top: 2px; }
.song-row .why { font-family: var(--serif-body); font-size: 17px; color: var(--ivory-dim); line-height: 1.5; margin-top: 6px; }
.song-row .side { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; padding-top: 4px; }
.song-row .live { font-family: var(--sans); font-size: 12px; color: var(--gold); white-space: nowrap; }
.song-row .arr { font-family: var(--sans); font-size: 12px; color: var(--ivory-faint); white-space: nowrap; }
.song-row .ask { font-family: var(--sans); font-size: 13px; font-weight: 600; color: var(--violet-2); text-decoration: none; white-space: nowrap; padding: 6px 0; }
.song-row .ask:hover, .song-row .ask:focus-visible { color: var(--gold); }
.song-group .empty-note { font-family: var(--serif-body); font-style: italic; color: var(--ivory-faint); padding: 14px 0; }
.hero .jump { display: inline-block; margin-top: 16px; font-family: var(--sans); font-size: 14px; color: var(--ivory-soft); text-decoration: none; border-bottom: 1px solid var(--hairline); padding-bottom: 2px; }
.hero .jump:hover, .hero .jump:focus-visible { color: var(--gold); border-color: var(--gold); }
@media (max-width: 620px) {
  .song-row { grid-template-columns: 34px minmax(0, 1fr); }
  .song-row .n { font-size: 22px; }
  .song-row .side { grid-column: 2; flex-direction: row; align-items: center; justify-content: space-between; padding-top: 6px; }
}
`;

function between(s, a, b, insert, anchorBefore) {
  const i = s.indexOf(a);
  if (i >= 0) { const j = s.indexOf(b, i) + b.length; return s.slice(0, i) + insert + s.slice(j); }
  const k = s.indexOf(anchorBefore);
  if (k < 0) throw new Error('anchor not found: ' + anchorBefore);
  return s.slice(0, k) + insert + s.slice(k);
}

function readPool(html) {
  const i = html.indexOf('var POOL = [');
  const j = html.indexOf('];', i);
  return vm.runInNewContext(html.slice(i + 11, j + 1));
}

function build(key) {
  const p = PAGES[key];
  const file = path.join(ROOT, p.file);
  let html = fs.readFileSync(file, 'utf8');
  const url = SITE + '/' + p.slug + '/';
  const pool = readPool(html);

  const seen = new Set();
  const groups = p.groups.map(g => ({ ...g, songs: [] }));
  const missing = [];
  pool.forEach(song => {
    const k = norm(song.title);
    if (seen.has(k)) return;
    seen.add(k);
    const g = groups.find(g => g.test(song.tags)) || null;
    if (!g) { missing.push(song.title); return; }
    g.songs.push(song);
  });
  if (missing.length) throw new Error(key + ': no group for ' + missing.join(', '));
  const all = groups.flatMap(g => g.songs);
  const N = all.length;
  const liveCount = all.filter(s => isLive(s.title)).length;
  const notLive = all.filter(s => !isLive(s.title)).map(s => s.title);
  const fill = s => s.replace(/\{N\}/g, N);

  let n = 0;
  const groupsHtml = groups.filter(g => g.songs.length).map(g => {
    const rows = g.songs.map(s => {
      n++;
      const live = isLive(s.title);
      return `
          <li class="song-row" data-live="${live ? 1 : 0}">
            <span class="n" aria-hidden="true">${String(n).padStart(2, '0')}</span>
            <div>
              <h4>${esc(s.title)}</h4>
              <p class="by">${esc(s.artist)}</p>
              <p class="why">${esc(s.reason)}</p>
            </div>
            <div class="side">
              ${live ? '<span class="live">Julie plays it live</span>' : '<span class="arr">Can be arranged</span>'}
              <a class="ask" href="/#inquire?song=${encodeURIComponent(s.title)}" data-song="${esc(s.title)}">Ask for it live</a>
            </div>
          </li>`;
    }).join('');
    return `
      <section class="song-group" id="${g.id}" aria-labelledby="${g.id}-h">
        <h3 id="${g.id}-h">${esc(g.h3)}</h3>
        <p class="group-intro">${esc(g.intro)}</p>
        <ol class="song-rows" start="${n - g.songs.length + 1}">${rows}
        </ol>
      </section>`;
  }).join('\n');

  const chips = groups.filter(g => g.songs.length).map(g => `<a class="list-chip" href="#${g.id}">${esc(g.h3.replace(/ recessional songs$/i, ''))}</a>`).join('');

  const section = `<!-- SONG-LIST:START (built by scripts/build-finder-lists.js) -->
  <section class="song-list" id="songs" aria-labelledby="songs-h">
    <h2 id="songs-h">${esc(fill(p.h2))}</h2>
    <p class="list-lede">${esc(p.lede)} ${liveCount === N ? 'She plays every one of them live.' : 'Julie plays ' + liveCount + ' of the ' + N + ' live today.'}</p>
    <p class="list-updated">Updated ${MODIFIED_TEXT}.</p>
    <div class="list-tools">
      <nav class="list-chips" aria-label="Jump to a style">${chips}</nav>
${liveCount === N ? '' : '      <label class="live-toggle"><input type="checkbox" id="onlyLive"> Only songs Julie plays live</label>\n'}    </div>
${groupsHtml}
  </section>
  <script>
  (function () {
    var box = document.getElementById('onlyLive');
    if (!box) return;
    box.addEventListener('change', function () {
      var on = box.checked;
      document.querySelectorAll('.song-row').forEach(function (li) { li.hidden = on && li.getAttribute('data-live') !== '1'; });
      document.querySelectorAll('.song-group').forEach(function (g) {
        var shown = g.querySelectorAll('.song-row:not([hidden])').length;
        var note = g.querySelector('.empty-note');
        if (!shown && !note) { note = document.createElement('p'); note.className = 'empty-note'; note.textContent = 'Julie can arrange any song in this group. Ask when you check your date.'; g.appendChild(note); }
        if (note) note.hidden = !!shown;
      });
      if (typeof gtag === 'function') gtag('event', 'list_filter', { finder: '${p.finder}', live_only: on });
    });
    document.querySelectorAll('.song-row .ask').forEach(function (a) {
      a.addEventListener('click', function () {
        if (typeof gtag === 'function') gtag('event', 'song_inquire_click', { finder: '${p.finder}', song: a.getAttribute('data-song'), source: 'list' });
      });
    });
  })();
  </script>
  <!-- SONG-LIST:END -->

  `;
  html = between(html, '<!-- SONG-LIST:START', '<!-- SONG-LIST:END -->\n\n  ', section, '<article class="guide">');

  // Jump link in the hero, right after the sub line.
  const jump = `<!-- SONG-LIST-JUMP --><a class="jump" href="#songs">${esc(fill(p.jump))}</a><!-- /SONG-LIST-JUMP -->`;
  if (html.includes('<!-- SONG-LIST-JUMP -->')) html = html.replace(/<!-- SONG-LIST-JUMP -->[\s\S]*?<!-- \/SONG-LIST-JUMP -->/, jump);
  else {
    const hs = html.indexOf('<header class="hero">');
    const sub = html.indexOf('</p>', html.indexOf('<p class="sub">', hs)) + 4;
    html = html.slice(0, sub) + '\n    ' + jump + html.slice(sub);
  }

  // CSS
  html = between(html, '/* SONG-LIST:CSS */', '/* /SONG-LIST:CSS */', '/* SONG-LIST:CSS */' + CSS + '/* /SONG-LIST:CSS */\n', '</style>');

  // ItemList JSON-LD (plus FAQPage when the page has none yet)
  const item = s => {
    const classical = s.tags.includes('classical') || s.tags.includes('modern-classical') || /^Traditional/.test(s.artist);
    if (classical) {
      const o = { '@type': 'MusicComposition', name: s.title };
      if (!/^Traditional/.test(s.artist)) o.composer = { '@type': 'Person', name: s.artist };
      return o;
    }
    return { '@type': 'MusicRecording', name: s.title, byArtist: { '@type': 'MusicGroup', name: s.artist.replace(/ version$/, '') } };
  };
  const itemList = { '@context': 'https://schema.org', '@type': 'ItemList', name: p.listName, url: url + '#songs', numberOfItems: N,
    itemListElement: all.map((s, i) => ({ '@type': 'ListItem', position: i + 1, item: item(s) })) };
  let ld = '<script type="application/ld+json">\n' + JSON.stringify(itemList) + '\n</script>\n';
  const hasFaq = /"@type":\s*"FAQPage"/.test(html.replace(/<!-- SONG-LIST:LD -->[\s\S]*?<!-- \/SONG-LIST:LD -->/, ''));
  if (!hasFaq) {
    const faqHtml = html.slice(html.indexOf('<section class="faq">'), html.indexOf('</section>', html.indexOf('<section class="faq">')));
    const strip = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ').trim();
    const qa = [...faqHtml.matchAll(/<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>/g)].map(m => ({ '@type': 'Question', name: strip(m[1]), acceptedAnswer: { '@type': 'Answer', text: strip(m[2]) } }));
    if (qa.length) ld += '<script type="application/ld+json">\n' + JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa }) + '\n</script>\n';
  }
  html = between(html, '<!-- SONG-LIST:LD -->', '<!-- /SONG-LIST:LD -->\n', '<!-- SONG-LIST:LD -->\n' + ld + '<!-- /SONG-LIST:LD -->\n', '<link rel="preconnect"');

  // dateModified on the WebApplication block.
  html = html.replace(/("@type": "WebApplication",[\s\S]*?"inLanguage": "en")(,\n  "dateModified": "[^"]*")?/, '$1,\n  "dateModified": "' + MODIFIED + '"');

  // Title and description now describe the list as well as the quiz.
  const title = fill(p.title), desc = fill(p.desc);
  html = html.replace(/<title>[^<]*<\/title>/, '<title>' + esc(title) + '</title>');
  html = html.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(desc) + '">');

  fs.writeFileSync(file, html);
  console.log(p.file + ': ' + N + ' songs, ' + liveCount + ' live' + (notLive.length ? ' (not in repertoire.json: ' + notLive.join('; ') + ')' : ''));
}

build('aisle');
build('recessional');
