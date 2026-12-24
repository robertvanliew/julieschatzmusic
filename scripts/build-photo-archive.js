#!/usr/bin/env node
/* Photo archive builder for julieschatzmusic.com
 *
 * Every photo on the site that opens the full-screen viewer (<figure class="pv-figure">)
 * gets its own record page at /photos/<slug>/, grouped by event on /photos/, the way a
 * museum or Wikimedia Commons file page works. The facts come from the figures
 * themselves (data-pv-* attributes and alt text), so each page stays the source of
 * truth; this script adds what a page cannot say on its own: the address, the event it
 * belongs to, the Wikidata items for its places and who is in the frame.
 *
 * Writes:
 *   photos/index.html               the archive (CollectionPage + ItemList)
 *   photos/<slug>/index.html        one record per photo (ItemPage + ImageObject)
 *   assets/data/photos.json         the whole register, machine readable
 *   data-pv-page on every figure    so the viewer links to the record and the
 *                                   "Copy credit line" button cites it
 *   sitemap.xml                     the archive URLs with their images
 *
 * RULES
 * - Only confirmed facts. A photo with no known date or place leaves that row out.
 * - Wikidata links only for items checked by hand (see PLACES). No guessed QIDs.
 * - The Met photos are by DJ DX and licensed through him; everything else is Julie's.
 * - Never a legal name for DJ DX, and nothing that says how he and Julie are related.
 *
 * Run after adding or changing a photo:   node scripts/build-photo-archive.js
 * Then stamp the files:                    node scripts/embed-photo-rights.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://julieschatzmusic.com';
const ARCHIVE = `${SITE}/photos/`;
const JULIE_ID = `${SITE}/#julie`;
const MODIFIED = '2026-12-18';
// A record whose files were re-cut later carries its own `modified` date; the archive
// page takes the latest of them, since it shows every record.
const LATEST = (recs) => recs.reduce((m, r) => (r.modified > m ? r.modified : m), MODIFIED);
const LICENSE = `${SITE}/photo-licensing/`;

const JULIE = { '@type': 'Person', '@id': JULIE_ID, name: 'Julie Schatz', url: `${SITE}/` };
const DJDX = {
  '@type': 'Person', '@id': 'https://djdxmusic.com/#djdx', name: 'DJ DX', url: 'https://djdxmusic.com/',
  sameAs: ['https://www.wikidata.org/wiki/Q17579958'],
};

// Wikidata items checked by hand on 2026-12-18 (label, description and, for the Met, collection).
const WD = (q) => `https://www.wikidata.org/wiki/${q}`;
const NYC = { '@type': 'City', name: 'New York City', sameAs: WD('Q60') };
const MET = { '@type': 'Museum', name: 'The Metropolitan Museum of Art', sameAs: [WD('Q160236'), 'https://www.metmuseum.org/'], containedInPlace: NYC };
const PLACES = [
  [/Metropolitan Museum of Art/, (name) => ({ '@type': 'Place', name, containedInPlace: MET })],
  [/Sag Harbor/, (name) => ({ '@type': 'Place', name, containedInPlace: { '@type': 'Place', name: 'Sag Harbor, New York', sameAs: WD('Q3087814') } })],
  [/Carlstadt/, (name) => ({ '@type': 'Place', name, containedInPlace: { '@type': 'Place', name: 'Carlstadt, New Jersey', sameAs: WD('Q1043422') } })],
  [/Totowa/, (name) => ({ '@type': 'Place', name, containedInPlace: { '@type': 'Place', name: 'Totowa, New Jersey', sameAs: WD('Q1082888') } })],
  [/Brookfield, Connecticut/, (name) => ({ '@type': 'Place', name, containedInPlace: { '@type': 'Place', name: 'Brookfield, Connecticut', sameAs: WD('Q225389') } })],
  [/^New York City$/, () => NYC],
  [/New York City/, (name) => ({ '@type': 'Place', name, containedInPlace: NYC })],
];
const placeLd = (name) => { if (!name) return null; for (const [re, f] of PLACES) if (re.test(name)) return f(name); return { '@type': 'Place', name }; };

// Events, newest first; undated ones after.
const GROUPS = [
  { id: 'met', title: 'Holiday party at The Met', meta: 'Charles Engelhard Court, The Metropolitan Museum of Art, December 16, 2026', date: '2026-12-16',
    text: 'Julie played violin through a corporate holiday party in the Engelhard Court, moving between the sculptures and around the reflecting pool. DJ DX took these photos.',
    href: '/the-met-nyc/', cta: 'Read about the night', event: `${SITE}/the-met-nyc/#event` },
  { id: 'the-grand', title: 'Wedding at The Grand', meta: 'Totowa, New Jersey, November 8, 2026', date: '2026-11-08',
    text: 'Electric jazz violin for a wedding ceremony and cocktail hour at The Grand in Totowa, New Jersey.',
    href: '/blog/the-grand-wedding-ceremony-cocktail-hour-jazz-violin/', cta: 'Read the story' },
  { id: 'il-villaggio', title: 'Wedding at Il Villaggio', meta: 'Carlstadt, New Jersey, September 2026', date: '2026-09',
    text: 'A wedding reception at Il Villaggio, with Julie on electric violin out on the dance floor.',
    href: '/il-villaggio-nj/', cta: 'About Il Villaggio weddings' },
  { id: 'candlewood-inn', title: 'Wedding at Candlewood Inn', meta: 'Brookfield, Connecticut, July 2026', date: '2026-07',
    text: 'A summer wedding ceremony on the lawn at Candlewood Inn.',
    href: '/blog/wedding-violinist-candlewood-inn-ct/', cta: 'Read the story' },
  { id: 'sag-harbor', title: 'Yacht parties at Sag Harbor Yacht Club', meta: 'Sag Harbor, New York',
    text: 'Violin on deck for yacht parties in the Hamptons, from sunset into the evening.',
    href: '/hamptons-yacht-events/', cta: 'Hamptons and yacht events' },
  { id: 'glasshouse', title: 'Corporate event at The Glasshouse', meta: 'New York City',
    text: 'Live violin for a corporate event at The Glasshouse.',
    href: '/corporate-events/', cta: 'Corporate events' },
  { id: 'weddings', title: 'Ceremonies and cocktail hours', meta: 'Weddings',
    text: "Two more wedding moments: the bride's entrance and a cocktail hour on a terrace at sunset.",
    href: '/weddings/', cta: 'Wedding music' },
  { id: 'birthday', title: 'Birthday celebration', meta: 'Private party',
    text: 'Violin for a birthday party on a monogrammed dance floor.',
    href: '/private-events/', cta: 'Private events' },
  { id: 'portraits', title: 'Portraits', meta: 'New York City',
    text: 'Julie at the piano and on electric violin.',
    href: '/#about', cta: 'About Julie' },
];

// One entry per picture: its address and event. `files` lists every full-size file
// the site uses for it (two pictures are stored twice).
const PHOTOS = [
  { slug: 'met-violin-among-the-sculptures', group: 'met', files: ['/assets/met/met-engelhard-court-violin-among-sculptures-full.webp'] },
  { slug: 'met-violin-at-the-reflecting-pool', group: 'met', files: ['/assets/met/met-engelhard-court-julie-schatz-violin-soul-shades-full.webp', '/assets/met/met-engelhard-court-julie-schatz-violin-soul-shades.webp'], modified: '2026-12-21' },
  { slug: 'met-violin-between-the-tables', group: 'met', files: ['/assets/met/met-engelhard-court-violin-between-tables-full.webp'] },
  { slug: 'met-party-under-diana', group: 'met', files: ['/assets/met/met-engelhard-court-baron-capital-holiday-party-crowd-full.webp', '/assets/met/met-engelhard-court-baron-capital-holiday-party-crowd.webp'], modified: '2026-12-21', people: [] },
  { slug: 'the-grand-before-the-ceremony', group: 'the-grand', date: '2026-11-08', files: ['/assets/photos/weddings/the-grand-wedding-violinist-red-dress-full.webp'], modified: '2026-12-23' },
  { slug: 'the-grand-ceremony-from-the-violin', group: 'the-grand', date: '2026-11-08', files: ['/assets/photos/weddings/the-grand-wedding-ceremony-altar-violin-full.webp'], modified: '2026-12-23' },
  { slug: 'il-villaggio-reception-dance-floor', group: 'il-villaggio', files: ['/assets/photos/weddings/il-villaggio-wedding-reception-violin-dance-floor-full.webp'] },
  { slug: 'candlewood-inn-guests-arriving', group: 'candlewood-inn', files: ['/assets/photos/weddings/candlewood-inn-wedding-guests-arriving-violin-full.webp'] },
  { slug: 'sag-harbor-sunset-on-deck', group: 'sag-harbor', files: ['/assets/photos/private/sag-harbor-yacht-club-violinist-sunset-deck-full.webp'] },
  { slug: 'sag-harbor-evening-yacht-party', group: 'sag-harbor', files: ['/assets/photos/private/sag-harbor-yacht-club-evening-yacht-party-violin-full.webp'] },
  { slug: 'glasshouse-corporate-event', group: 'glasshouse', files: ['/assets/photos/corporate/the-glasshouse-corporate-event-violinist-nyc-full.webp'] },
  { slug: 'bride-entrance-solo-violin', group: 'weddings', files: ['/assets/photos/weddings/bride-entrance-solo-violin-garden-aisle-full.webp'], modified: '2026-12-23' },
  { slug: 'cocktail-hour-terrace-sunset', group: 'weddings', files: ['/assets/photos/weddings/wedding-cocktail-hour-violinist-terrace-sunset-full.webp'] },
  { slug: 'birthday-celebration-violin', group: 'birthday', files: ['/assets/photos/julie-schatz-bday-party-event.webp'] },
  { slug: 'steinway-midtown-at-dusk', group: 'portraits', files: ['/assets/photos/about/julie-schatz-steinway-piano-manhattan-skyline-full.webp', '/assets/photos/julie-schatz-blacksteinway-nyc.webp'] },
  { slug: 'electric-violin-new-york-loft', group: 'portraits', files: ['/assets/photos/about/julie-schatz-electric-violin-new-york-loft-full.webp', '/assets/photos/julie-schatz-event-719.webp'] },
  { slug: 'white-steinway-grand', group: 'portraits', files: ['/assets/photos/julie-schatz-steinway-2026.webp'] },
  { slug: 'black-grand-piano-portrait', group: 'portraits', files: ['/assets/photos/about/julie-schatz-grand-piano-portrait-full.webp'], modified: '2026-12-24' },
];

/* ── Read the figures ─────────────────────────────────────── */
const SKIP_DIRS = new Set(['node_modules', '.git', '.vercel', 'photos', 'scripts', 'assets', 'api', 'data']);
function htmlFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name) && !e.name.startsWith('.')) htmlFiles(path.join(dir, e.name), out); }
    else if (e.name.endsWith('.html')) out.push(path.join(dir, e.name));
  }
  return out;
}
const FIG_RE = /<figure class="pv-figure([^"]*)"([^>]*)>([\s\S]*?)<\/figure>/g;
const attrs = (s) => { const a = {}; for (const m of s.matchAll(/data-pv-([a-z]+)="([^"]*)"/g)) a[m[1]] = m[2]; return a; };
const unent = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const byFile = new Map();
for (const p of PHOTOS) for (const f of p.files) byFile.set(f, p);
const pages = htmlFiles(ROOT);
// Some files answer at another address (vercel.json), such as bookings/duo.html.
const ADDRESS = new Map((JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).rewrites || []).map(r => [r.destination, r.source]));
const seen = new Map(); // slug -> facts
const unknown = new Set();
for (const file of pages) {
  const h = fs.readFileSync(file, 'utf8');
  for (const m of h.matchAll(FIG_RE)) {
    const a = attrs(m[2]);
    // Someone else's photo shown with permission: not ours to archive or license.
    if (a.courtesy) continue;
    const p = byFile.get(a.full);
    if (!p) { unknown.add(`${a.full} (${path.relative(ROOT, file)})`); continue; }
    const img = m[3].match(/<img[^>]*>/)?.[0] || '';
    const alt = unent(img.match(/alt="([^"]*)"/)?.[1]);
    if (!seen.has(p.slug)) seen.set(p.slug, { ...a, alt, usedOn: new Set() });
    seen.get(p.slug).usedOn.add(ADDRESS.get('/' + path.relative(ROOT, file).split(path.sep).join('/')) || '/' + path.relative(ROOT, file).split(path.sep).join('/').replace(/index\.html$/, '').replace(/\.html$/, '/'));
  }
}
if (unknown.size) { console.error('Photos in the viewer with no archive entry (add them to PHOTOS):\n  ' + [...unknown].join('\n  ')); process.exit(1); }
const missing = PHOTOS.filter(p => !seen.has(p.slug));
if (missing.length) { console.error('Archive entries no page uses: ' + missing.map(p => p.slug).join(', ')); process.exit(1); }

/* ── Records ──────────────────────────────────────────────── */
const exists = (u) => fs.existsSync(path.join(ROOT, u));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const humanDate = (d) => { if (!d) return ''; const [y, m, day] = d.split('-'); return day ? `${MONTHS[+m - 1]} ${+day}, ${y}` : m ? `${MONTHS[+m - 1]} ${y}` : y; };
function variants(full) {
  const stem = full.replace(/(-full)?\.webp$/, '');
  const pick = (...c) => c.find(exists);
  return {
    thumb: pick(`${stem}-480.webp`, `${stem}-640.webp`) || full,
    large: pick(`${stem}-1200.webp`, full) || full,
    jpg: pick(`${stem}.jpg`, `${stem}-full.jpg`),
  };
}

const records = PHOTOS.map((p) => {
  const f = seen.get(p.slug);
  const g = GROUPS.find(x => x.id === p.group);
  const credit = unent(f.credit) || 'Julie Schatz';
  const date = f.date || p.date || '';
  const year = (date.match(/^\d{4}/) || [])[0];
  const rights = unent(f.rights) || `© ${year ? year + ' ' : ''}${credit}. All rights reserved.`;
  const v = variants(p.files[0]);
  const people = p.people ?? (/Julie Schatz/.test(f.alt) ? ['julie'] : []);
  return {
    slug: p.slug, url: `${ARCHIVE}${p.slug}/`, group: g.id, modified: p.modified || MODIFIED,
    title: unent(f.title), alt: f.alt, type: unent(f.type), place: unent(f.place), date,
    credit, rights, license: unent(f.license) || '/photo-licensing/', acquire: unent(f.acquire) || '/photo-licensing/#request',
    w: +f.w, h: +f.h, full: p.files[0], files: p.files, thumb: v.thumb, large: v.large, jpg: v.jpg,
    people, usedOn: [...f.usedOn].sort(),
  };
});
const recBy = new Map(records.map(r => [r.slug, r]));
const groups = GROUPS.map(g => ({ ...g, photos: records.filter(r => r.group === g.id) })).filter(g => g.photos.length);

/* ── Structured data ──────────────────────────────────────── */
const creatorOf = (credit) => credit === 'DJ DX' ? DJDX : credit === 'Julie Schatz' ? JULIE : { '@type': 'Person', name: credit };
function imageLd(r) {
  const g = groups.find(x => x.id === r.group);
  const year = (r.date.match(/^\d{4}/) || [])[0];
  const who = creatorOf(r.credit);
  const about = [...(r.people.includes('julie') ? [{ '@id': JULIE_ID }] : []), ...(g.event ? [{ '@id': g.event }] : [])];
  const place = placeLd(r.place);
  return {
    '@type': 'ImageObject',
    '@id': `${r.url}#image`,
    url: `${SITE}${r.full}`,
    contentUrl: `${SITE}${r.full}`,
    thumbnailUrl: `${SITE}${r.thumb}`,
    encodingFormat: 'image/webp',
    name: r.title,
    caption: r.title,
    description: r.alt,
    width: { '@type': 'QuantitativeValue', value: r.w, unitCode: 'E37' },
    height: { '@type': 'QuantitativeValue', value: r.h, unitCode: 'E37' },
    ...(r.date ? { dateCreated: r.date } : {}),
    ...(place ? { contentLocation: place } : {}),
    ...(about.length ? { about } : {}),
    ...(r.people.includes('julie') ? { mentions: [{ '@id': JULIE_ID }] } : {}),
    creator: who,
    copyrightHolder: who,
    ...(year ? { copyrightYear: +year } : {}),
    copyrightNotice: r.rights,
    creditText: r.credit === 'Julie Schatz' ? 'Julie Schatz / julieschatzmusic.com' : r.credit,
    license: `${SITE}${r.license}`,
    acquireLicensePage: `${SITE}${r.acquire}`,
    mainEntityOfPage: r.url,
    representativeOfPage: true,
    isPartOf: { '@id': `${ARCHIVE}#collection` },
    inLanguage: 'en-US',
    isFamilyFriendly: true,
  };
}
const ld = (obj) => `<script type="application/ld+json">\n${JSON.stringify(obj, null, 2).replace(/</g, '\\u003c')}\n</script>`;

/* ── Page shell, taken from the licensing page ────────────── */
const tpl = fs.readFileSync(path.join(ROOT, 'photo-licensing.html'), 'utf8');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error(`template marker missing: ${a} / ${b}`); return s.slice(i, j); };
const HEAD_TOP = tpl.slice(0, tpl.indexOf('<meta charset'));
const HEAD_ASSETS = cut(tpl, '<link rel="preconnect"', '<style>\n.lic-rules');
const NAV = cut(tpl, '<body>', '  <main class="region-main">');
const FOOT = tpl.slice(tpl.indexOf('  </main>') + '  </main>'.length)
  .replace('<script src="/assets/js/global-inquire-cta.js" defer></script>', '<script src="/assets/js/photo-viewer.js" defer></script>\n<script src="/assets/js/global-inquire-cta.js" defer></script>');

const CSS = `<link rel="stylesheet" href="/assets/css/photo-viewer.css">
<style>
/* Photo archive and photo records. Brand tokens from the page :root and photo-viewer.css. */
main.pa-main { max-width:1160px; }
.pa-intro { max-width:62ch; }
.pa-stats { display:flex; flex-wrap:wrap; gap:12px 40px; margin:8px 0 8px; }
.pa-stats dt { font-family:'Inter',sans-serif; font-size:13px; color:var(--pv-gold); margin-bottom:2px; }
.pa-stats dd { font-family:'Playfair Display',serif; font-style:italic; font-size:30px; color:var(--ivory); }
.pa-stats dd a { color:var(--ivory); text-decoration:underline; text-decoration-color:rgba(212,184,114,0.45); text-underline-offset:4px; font-size:22px; }
.pa-index { list-style:none; display:flex; flex-wrap:wrap; gap:10px 12px; margin:32px 0 8px; padding:0; }
.pa-index a { display:inline-flex; align-items:center; min-height:44px; padding:8px 18px; border:1px solid var(--hairline-strong); border-radius:999px; font-family:'Inter',sans-serif; font-size:14px; color:var(--ivory); text-decoration:none; transition:border-color 0.2s ease, color 0.2s ease; }
.pa-index a:hover { border-color:var(--pv-gold); color:var(--pv-gold); }
.pa-set { margin-top:72px; padding-top:32px; border-top:1px solid var(--hairline); scroll-margin-top:40px; }
.pa-set-head { display:flex; flex-wrap:wrap; align-items:baseline; justify-content:space-between; gap:8px 24px; margin-bottom:8px; }
main.region-main .pa-set h2 { margin:0; }
.pa-meta { font-family:'Inter',sans-serif !important; font-size:14px !important; color:var(--ivory-soft) !important; margin:6px 0 14px !important; }
.pa-more { font-family:'Inter',sans-serif; font-size:14px; color:var(--ivory); text-decoration:underline; text-decoration-color:rgba(212,184,114,0.45); text-underline-offset:4px; }
.pa-grid { list-style:none; margin:18px 0 0; padding:0; display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:16px; }
.pa-tile { display:block; color:var(--ivory); text-decoration:none; }
.pa-tile img { display:block; width:100%; aspect-ratio:4/5; object-fit:cover; border-radius:10px; border:1px solid var(--hairline); background:var(--pv-mat); transition:transform 0.4s var(--pv-ease), border-color 0.3s ease; }
.pa-tile span { display:block; margin-top:10px; font-family:'Inter',sans-serif; font-size:14px; line-height:1.4; color:var(--ivory-dim); }
.pa-tile:hover img { transform:translateY(-3px); border-color:var(--pv-gold-line); }
.pa-tile:hover span { color:var(--ivory); }
.pa-tile[aria-current="page"] img { border-color:var(--pv-gold); }
.pa-tile:focus-visible, .pa-index a:focus-visible, .pa-more:focus-visible, .pr-step a:focus-visible, .pr-facts a:focus-visible, .pr-people a:focus-visible, .pa-events a:focus-visible { outline:2px solid var(--pv-gold); outline-offset:3px; border-radius:6px; }
.pr-sheet { display:grid; grid-template-columns:minmax(0,1.05fr) minmax(0,1fr); gap:48px; align-items:start; margin-top:8px; }
.pr-sheet .pv-figure { margin:0; }
.pr-sheet .pv-figure img { aspect-ratio:auto; object-fit:contain; max-height:82vh; width:auto; max-width:100%; margin:0 auto; }
.pr-count { font-family:'Inter',sans-serif; font-size:13px; color:var(--pv-gold); margin-bottom:12px; }
main.region-main .pr-record h1 { font-size:clamp(36px, 4vw, 54px); margin-bottom:18px; overflow-wrap:break-word; min-width:0; }
.pr-facts { display:grid; grid-template-columns:minmax(0,9rem) minmax(0,1fr); margin:20px 0 22px; border-top:1px solid var(--hairline); }
.pr-facts dt, .pr-facts dd { padding:12px 0; border-bottom:1px solid var(--hairline); }
.pr-facts dt { font-family:'Inter',sans-serif; font-size:13px; color:var(--pv-gold); padding-top:15px; }
.pr-facts dd { font-family:'Cormorant Garamond',serif; font-size:19px; line-height:1.4; color:var(--ivory); min-width:0; overflow-wrap:anywhere; }
.pr-facts a, .pr-people a { color:var(--ivory); text-decoration:underline; text-decoration-color:rgba(212,184,114,0.45); text-underline-offset:3px; }
.pr-actions { display:flex; flex-wrap:wrap; gap:12px; margin:8px 0 24px; }
.pr-line { display:inline-flex; align-items:center; min-height:48px; padding:12px 24px; border:1px solid var(--hairline-strong); border-radius:999px; font-family:'Inter',sans-serif; font-size:15px; color:var(--ivory); text-decoration:none; transition:border-color 0.2s ease, color 0.2s ease; }
.pr-line:hover { border-color:var(--pv-gold); color:var(--pv-gold); }
.pr-line:focus-visible { outline:2px solid var(--pv-gold); outline-offset:3px; }
.pr-step { display:flex; justify-content:space-between; gap:16px; padding-top:16px; border-top:1px solid var(--hairline); font-family:'Inter',sans-serif; font-size:15px; }
.pr-step a { color:var(--ivory-dim); text-decoration:none; min-height:44px; display:inline-flex; align-items:center; }
.pr-step a:hover { color:var(--ivory); }
.pa-events { list-style:none; margin:18px 0 0; padding:0; display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:14px 24px; }
.pa-events a { display:flex; gap:14px; align-items:center; color:var(--ivory); text-decoration:none; padding:6px 0; }
.pa-events img { width:64px; height:80px; object-fit:cover; border-radius:8px; border:1px solid var(--hairline); flex:none; }
.pa-events b { display:block; font-family:'Cormorant Garamond',serif; font-weight:400; font-size:19px; line-height:1.25; }
.pa-events small { display:block; font-family:'Inter',sans-serif; font-size:13px; color:var(--ivory-soft); margin-top:3px; }
@media (max-width:1000px) { .pa-grid { grid-template-columns:repeat(3, minmax(0,1fr)); } .pa-events { grid-template-columns:repeat(2, minmax(0,1fr)); } }
@media (max-width:820px) { .pr-sheet { grid-template-columns:minmax(0,1fr); gap:28px; } .pr-sheet .pv-figure img { max-height:70vh; } }
@media (max-width:680px) { .pa-grid { grid-template-columns:repeat(2, minmax(0,1fr)); gap:12px; } .pa-events { grid-template-columns:minmax(0,1fr); } .pr-facts { grid-template-columns:minmax(0,1fr); } .pr-facts dt { border-bottom:0; padding-bottom:0; } }
@media (prefers-reduced-motion: reduce) { .pa-tile img { transition:none; } .pa-tile:hover img { transform:none; } }
</style>
<link rel="stylesheet" href="/assets/css/inner-page.css">`;

function page({ title, desc, url, image, imageAlt, ldBlocks, main }) {
  return `${HEAD_TOP}<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">${/-share\.jpg$/.test(image) ? '\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">' : ''}
<meta property="og:image:alt" content="${esc(imageAlt)}">
<meta property="og:site_name" content="Julie Schatz Music">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${image}">
<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
<link rel="icon" type="image/png" sizes="48x48" href="/assets/favicon-48.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">

${ldBlocks.map(ld).join('\n')}

${HEAD_ASSETS}${CSS}
</head>
${NAV}  <main class="region-main pa-main">
${main}
  </main>${FOOT}`;
}
const clip = (s, n) => s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
const ogImage = (r) => `${SITE}${r.jpg || r.large}`;
const pvAttrs = (r, group) => `data-pv-group="${group}" data-pv-full="${r.full}" data-pv-w="${r.w}" data-pv-h="${r.h}" data-pv-title="${esc(r.title)}"${r.type ? ` data-pv-type="${esc(r.type)}"` : ''}${r.place ? ` data-pv-place="${esc(r.place)}"` : ''}${r.date ? ` data-pv-date="${r.date}"` : ''} data-pv-credit="${esc(r.credit)}" data-pv-rights="${esc(r.rights)}" data-pv-license="${r.license}" data-pv-acquire="${r.acquire}" data-pv-page="${r.url}"`;
// A tile is a plain link to the photo's page; photo-viewer.js opens it in the pop-out.
const tile = (r, current) => `<li><a class="pa-tile" href="/photos/${r.slug}/" ${pvAttrs(r, 'archive')}${current ? ' aria-current="page"' : ''}><img src="${r.thumb}" alt="${esc(r.alt)}" width="480" height="600" loading="lazy" decoding="async"><span>${esc(r.title)}</span></a></li>`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ── The archive ──────────────────────────────────────────── */
const archiveDesc = `${records.length} photos of Julie Schatz on violin and piano at The Met, weddings, yacht parties and corporate events, each with its place, date, photographer and license.`;
const archiveMain = `    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span aria-current="page">Photo archive</span></nav>
    <h1>Photo archive</h1>
    <p class="pa-intro">Julie at weddings, parties and corporate events. Every photo has its own page with the place, the date, the photographer, who holds the copyright and how to credit it. Select a photo to see it large, zoom in and read its details.</p>
    <dl class="pa-stats">
      <div><dt>Photos</dt><dd>${records.length}</dd></div>
      <div><dt>Events and sets</dt><dd>${groups.length}</dd></div>
      <div><dt>Rights</dt><dd><a href="/photo-licensing/">Licensing</a></dd></div>
    </dl>
    <ul class="pa-index" aria-label="Events in the archive">
${groups.map(g => `      <li><a href="#${g.id}">${esc(g.title)}</a></li>`).join('\n')}
    </ul>
${groups.map(g => `
    <section class="pa-set" id="${g.id}" aria-labelledby="${g.id}-h">
      <div class="pa-set-head"><h2 id="${g.id}-h">${esc(g.title)}</h2><a class="pa-more" href="${g.href}">${esc(g.cta)}</a></div>
      <p class="pa-meta">${esc(g.meta)}, ${plural(g.photos.length, 'photo')}</p>
      <p>${esc(g.text)}</p>
      <ul class="pa-grid">
        ${g.photos.map(r => tile(r)).join('\n        ')}
      </ul>
    </section>`).join('\n')}

    <section class="region-cta">
      <h2>Planning an event like these?</h2>
      <p>Send the date and the venue, and Julie replies within 24 hours with availability and a quote.</p>
      <a href="/#inquire" class="cta-primary">Check your date</a>
    </section>`;

const archiveLd = [
  {
    '@context': 'https://schema.org', '@type': 'CollectionPage', '@id': `${ARCHIVE}#collection`, url: ARCHIVE,
    name: 'Julie Schatz photo archive', description: archiveDesc, inLanguage: 'en-US',
    isPartOf: { '@id': `${SITE}/#website` }, about: { '@id': JULIE_ID }, dateModified: LATEST(records),
    license: LICENSE, copyrightHolder: { '@id': JULIE_ID },
    breadcrumb: { '@id': `${ARCHIVE}#breadcrumb` },
    mainEntity: {
      '@type': 'ItemList', numberOfItems: records.length,
      itemListElement: records.map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: r.url, name: r.title, item: { '@id': `${r.url}#image` } })),
    },
    hasPart: groups.map(g => ({ '@type': 'ImageGallery', name: g.title, url: `${ARCHIVE}#${g.id}`, ...(g.event ? { about: { '@id': g.event } } : {}), associatedMedia: g.photos.map(r => ({ '@id': `${r.url}#image` })) })),
  },
  { '@context': 'https://schema.org', '@type': 'BreadcrumbList', '@id': `${ARCHIVE}#breadcrumb`, itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
    { '@type': 'ListItem', position: 2, name: 'Photo archive', item: ARCHIVE },
  ] },
];
const hero = recBy.get('met-violin-at-the-reflecting-pool');
const out = [];
const write = (rel, html) => { const f = path.join(ROOT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); out.push(rel); };
write('photos/index.html', page({
  title: 'Photo Archive: Julie Schatz at Events | Julie Schatz Music', desc: archiveDesc, url: ARCHIVE,
  image: ogImage(hero), imageAlt: hero.alt, ldBlocks: archiveLd, main: archiveMain,
}));

/* ── One page per photo ───────────────────────────────────── */
for (const g of groups) {
  g.photos.forEach((r, i) => {
    const prev = g.photos[(i - 1 + g.photos.length) % g.photos.length];
    const next = g.photos[(i + 1) % g.photos.length];
    const others = groups.filter(o => o.id !== g.id);
    const when = humanDate(r.date);
    const confirmed = r.credit === 'DJ DX' ? 'DJ DX' : r.credit;
    const facts = [
      ['Event', r.type ? `<a href="${g.href}">${esc(r.type)}</a>` : ''],
      ['Place', esc(r.place)],
      ['Date', r.date ? `<time datetime="${r.date}">${esc(when)}</time>` : ''],
      ['In the photo', r.people.includes('julie') ? '<a href="/#about">Julie Schatz</a>, violinist and pianist' : 'Guests at the event'],
      ['Photographer', r.credit === 'DJ DX' ? '<a href="https://djdxmusic.com/" rel="noopener">DJ DX</a>' : esc(confirmed)],
      ['Copyright', esc(r.rights)],
      ['License', `<a href="${r.license}">Rights managed, permission required</a>`],
      ['Size', `${r.w} × ${r.h} pixels`],
    ].filter(([, v]) => v);
    const figAttrs = pvAttrs(r, 'record');
    const main = `    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/photos/">Photo archive</a><span aria-hidden="true">/</span><a href="/photos/#${g.id}">${esc(g.title)}</a></nav>
    <article class="pr-sheet">
      <figure class="pv-figure" ${figAttrs}>
        <button type="button" class="pv-open" aria-label="View full screen: ${esc(r.title)}"><img src="${r.large}" alt="${esc(r.alt)}" width="${r.w}" height="${r.h}" fetchpriority="high" decoding="async"></button>
        <figcaption>Select the photo to see it full screen. Photo: ${esc(r.credit)}</figcaption>
      </figure>
      <div class="pr-record">
        <p class="pr-count">${g.photos.length > 1 ? `Photo ${i + 1} of ${g.photos.length}, ${esc(g.title)}` : esc(g.title)}</p>
        <h1>${esc(r.title)}</h1>
        <p>${esc(r.alt)}.</p>
        <dl class="pr-facts">
${facts.map(([k, v]) => `          <dt>${k}</dt><dd>${v}</dd>`).join('\n')}
        </dl>
        <div class="pr-actions">
          <a class="cta-primary" href="/#inquire">Check your date</a>
          <a class="pr-line" href="${r.acquire}">Request a license</a>
          <button type="button" class="ms-btn" data-share data-share-kind="photo" data-share-url="${r.url.replace(SITE, '')}" data-share-title="${esc(r.title)} | ${r.credit === 'Julie Schatz' ? 'Julie Schatz' : `Photo: ${esc(r.credit)}`}" data-share-image="${r.full}"${r.credit === 'Julie Schatz' ? '' : ' data-share-own="false"'} aria-expanded="false" hidden>Share</button>
        </div>
${g.photos.length > 1 ? `        <nav class="pr-step" aria-label="More photos from this event">
          <a href="/photos/${prev.slug}/" rel="prev">Previous: ${esc(clip(prev.title, 34))}</a>
          <a href="/photos/${next.slug}/" rel="next">Next: ${esc(clip(next.title, 34))}</a>
        </nav>` : ''}
      </div>
    </article>
${g.photos.length > 1 ? `
    <section class="pa-set" aria-labelledby="set-h">
      <div class="pa-set-head"><h2 id="set-h">${esc(g.title)}</h2><a class="pa-more" href="${g.href}">${esc(g.cta)}</a></div>
      <p class="pa-meta">${esc(g.meta)}, ${plural(g.photos.length, 'photo')}</p>
      <ul class="pa-grid">
        ${g.photos.map(o => tile(o, o === r)).join('\n        ')}
      </ul>
    </section>` : ''}

    <section class="pa-set" aria-labelledby="more-h">
      <div class="pa-set-head"><h2 id="more-h">More from the archive</h2><a class="pa-more" href="/photos/">See every photo</a></div>
      <ul class="pa-events">
${others.map(o => `        <li><a href="/photos/${o.photos[0].slug}/"><img src="${o.photos[0].thumb}" alt="" width="64" height="80" loading="lazy" decoding="async"><span><b>${esc(o.title)}</b><small>${plural(o.photos.length, 'photo')}</small></span></a></li>`).join('\n')}
      </ul>
    </section>`;
    const desc = clip(`${r.alt}.${when ? ` ${when}.` : ''} Photo record with place, date, credit and license.`, 158);
    const blocks = [
      { '@context': 'https://schema.org', '@type': 'ItemPage', '@id': r.url, url: r.url, name: `${r.title}: ${g.title}`, description: r.alt, inLanguage: 'en-US',
        isPartOf: { '@type': 'CollectionPage', '@id': `${ARCHIVE}#collection`, name: 'Julie Schatz photo archive', url: ARCHIVE },
        primaryImageOfPage: { '@id': `${r.url}#image` }, breadcrumb: { '@id': `${r.url}#breadcrumb` },
        ...(r.people.includes('julie') ? { about: { '@id': JULIE_ID } } : {}), dateModified: r.modified,
        relatedLink: [`${SITE}${g.href.startsWith('/#') ? '/' : g.href}`, ...r.usedOn.filter(u => u !== g.href).map(u => `${SITE}${u}`)].filter((u, k, a) => a.indexOf(u) === k) },
      { '@context': 'https://schema.org', ...imageLd(r) },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', '@id': `${r.url}#breadcrumb`, itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Photo archive', item: ARCHIVE },
        { '@type': 'ListItem', position: 3, name: r.title, item: r.url },
      ] },
    ];
    write(`photos/${r.slug}/index.html`, page({
      title: `${r.title} | Julie Schatz`, desc, url: r.url, image: `${SITE}/assets/photos/share/${r.slug}-share.jpg`, imageAlt: r.alt, ldBlocks: blocks, main,
    }));
  });
}

/* ── The register ─────────────────────────────────────────── */
const register = {
  name: 'Julie Schatz photo archive', url: ARCHIVE, license: LICENSE, dateModified: LATEST(records),
  note: 'Every photo is protected by copyright. Linking is welcome; any other use needs written permission. See the license URL.',
  photos: records.map(r => ({
    url: r.url, title: r.title, description: r.alt, event: groups.find(g => g.id === r.group).title, type: r.type || undefined,
    place: r.place || undefined, placeWikidata: [placeLd(r.place)].filter(Boolean).flatMap(p => [p.sameAs, p.containedInPlace?.sameAs, p.containedInPlace?.containedInPlace?.sameAs]).flat().filter(u => u && u.includes('wikidata')).filter((u, k, a) => a.indexOf(u) === k),
    date: r.date || undefined, people: r.people.includes('julie') ? [JULIE_ID] : [], photographer: r.credit, copyright: r.rights,
    license: `${SITE}${r.license}`, image: `${SITE}${r.full}`, files: r.files, width: r.w, height: r.h, usedOn: r.usedOn.map(u => `${SITE}${u}`),
  })),
};
write('assets/data/photos.json', JSON.stringify(register, null, 2) + '\n');

/* ── Link every figure to its record ──────────────────────── */
let linked = 0;
for (const file of pages) {
  const h = fs.readFileSync(file, 'utf8');
  const next = h.replace(FIG_RE, (whole, cls, at, inner) => {
    const a = attrs(at);
    const p = byFile.get(a.full);
    if (!p) return whole;
    const url = `${ARCHIVE}${p.slug}/`;
    let at2 = at.replace(/\s*data-pv-page="[^"]*"/, '') + ` data-pv-page="${url}"`;
    if (!a.date && p.date) at2 += ` data-pv-date="${p.date}"`;
    // The caption is a plain link to the record, so search engines can reach it.
    const onArchive = path.relative(ROOT, file).split(path.sep)[0] === 'photos';
    const inner2 = onArchive ? inner : inner.replace(/(<figcaption[^>]*>)([^<]+)(<\/figcaption>)/, (m, o, text, c) => `${o}<a href="${url.replace(SITE, '')}">${text}</a>${c}`);
    if (at2 === at && inner2 === inner) return whole;
    linked++;
    return `<figure class="pv-figure${cls}"${at2}>${inner2}</figure>`;
  });
  if (next !== h) fs.writeFileSync(file, next);
}

/* ── Sitemap ──────────────────────────────────────────────── */
const smPath = path.join(ROOT, 'sitemap.xml');
let sm = fs.readFileSync(smPath, 'utf8').replace(/\s*<!-- PHOTO-ARCHIVE:START -->[\s\S]*?<!-- PHOTO-ARCHIVE:END -->/, '');
const imgXml = (r) => `<image:image><image:loc>${SITE}${r.full}</image:loc><image:title>${esc(r.title)}</image:title></image:image>`;
const smBlock = `
  <!-- PHOTO-ARCHIVE:START -->
  <url><loc>${ARCHIVE}</loc><lastmod>${LATEST(records)}</lastmod>${records.map(imgXml).join('')}</url>
${records.map(r => `  <url><loc>${r.url}</loc><lastmod>${r.modified}</lastmod>${imgXml(r)}</url>`).join('\n')}
  <!-- PHOTO-ARCHIVE:END -->`;
sm = sm.replace('</urlset>', `${smBlock}\n</urlset>`);
fs.writeFileSync(smPath, sm);

console.log(`archive: ${records.length} photos in ${groups.length} groups; ${out.length} files written; ${linked} figures linked`);
