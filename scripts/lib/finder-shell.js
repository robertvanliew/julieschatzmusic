// Shared parts of the seven song finder pages: menu, phone drawer, footer, opening
// photos, clips and the "more song finders" cards. Used by build-parent-dance-lists.js.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const esc = s => String(s).replace(/&(?!\w+;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found: ' + a); return s.slice(i, j + b.length); };

// Menu and drawer come from a standard inner page, the full footer from the NYC wedding page.
const hamptons = read('hamptons-yacht-events.html'), nyc = read('wedding-violinist-nyc.html');
const NAV = cut(hamptons, '<nav class="site-nav">', '</nav>') + '\n' + hamptons.slice(hamptons.indexOf('<div class="nav-drawer" id="mobileDrawer"'), hamptons.indexOf('<main class="region-main mp">')).trim();
const FOOTER = cut(nyc, '<footer class="site-footer">', '</footer>').replace(/^ {2}/gm, '').replace('<span id="year"></span>', String(new Date().getFullYear()));
const DRAWER = '<script>\n(function () {\n  var burger' + cut(hamptons, " = document.getElementById('navHamburger')", '</script>');

const HEAD = `<link rel="preconnect" href="https://fonts.googleapis.com" crossorigin>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;1,400&family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/nav-dropdown.css">
<link rel="stylesheet" href="/assets/css/photo-viewer.css">
<link rel="stylesheet" href="/assets/css/museum-page.css">
<link rel="stylesheet" href="/assets/css/clip-player.css">
<link rel="stylesheet" href="/assets/css/music-plan.css">
<link rel="stylesheet" href="/assets/css/song-finder.css">`;
const SCRIPTS = `<script src="/assets/js/global-inquire-cta.js" defer></script>
<script src="/assets/js/nav-dropdown.js" defer></script>
<script src="/assets/js/photo-viewer.js" defer></script>
<script src="/assets/js/clip-player.js" defer></script>`;

const FINDERS = ['wedding-song-finder.html', 'walking-down-the-aisle-song-finder.html', 'recessional-song-finder.html', 'first-dance-song-finder.html', 'parent-dance-song-finder.html', 'father-daughter-dance-songs.html', 'mother-son-dance-songs.html'];
const others = fs.readdirSync(ROOT).filter(f => f.endsWith('.html') && !FINDERS.includes(f));
const figs = {}, images = {};
for (const f of others.concat(fs.readdirSync(path.join(ROOT, 'photos')).map(d => 'photos/' + d + '/index.html').filter(f => fs.existsSync(path.join(ROOT, f))))) {
  const s = read(f);
  for (const m of s.match(/<figure class="pv-figure"[\s\S]*?<\/figure>/g) || []) {
    const slug = (m.match(/data-pv-page="[^"]*\/photos\/([^"\/]+)\//) || [])[1];
    if (slug && !figs[slug] && /srcset=/.test(m) && /data-pv-full="[^"]*-full\.webp|grand-piano/.test(m)) figs[slug] = m;
  }
  for (const m of s.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g) || []) {
    let d; try { d = JSON.parse(m.replace(/<\/?script[^>]*>/g, '')); } catch (e) { continue; }
    (function walk(o) { if (!o || typeof o !== 'object') return; if (o['@type'] === 'ImageObject' && o.contentUrl && o.license && !images[o.contentUrl]) images[o.contentUrl] = o; Object.values(o).forEach(walk); })(d);
  }
}
function figure(slug, main) {
  let m = figs[slug]; if (!m) throw new Error('no photo figure for ' + slug);
  m = m.replace(/data-pv-group="[^"]*"/, 'data-pv-group="page"').replace(/\s(?:loading|fetchpriority|sizes)="[^"]*"/g, '')
    .replace(/<img /, main ? '<img fetchpriority="high" sizes="(max-width:760px) 92vw, 560px" ' : '<img loading="lazy" sizes="(max-width:760px) 30vw, 180px" ');
  return m.replace(/\n\s*/g, '\n          ').replace(/\n\s*<\/figure>/, '\n        </figure>');
}
function media(photos) {
  return `<div class="mp-media">
        ${figure(photos[0], true)}
        <div class="mp-thumbs">
        ${photos.slice(1).map(p => figure(p)).join('\n        ')}
        </div>
      </div>`;
}
// The main photo is asked for early on wide screens only; on phones the quiz comes first.
function preload(photos) {
  const f = figure(photos[0], true), src = f.match(/ src="([^"]+)"/)[1], set = f.match(/srcset="([^"]+)"/)[1];
  return `<link rel="preload" as="image" href="${src}" imagesrcset="${set}" imagesizes="560px" media="(min-width:761px)" fetchpriority="high">`;
}
function photoLd(photos) {
  const graph = photos.map(p => { const full = 'https://julieschatzmusic.com' + figs[p].match(/data-pv-full="([^"]+)"/)[1]; return images[full]; }).filter(Boolean);
  return graph.length ? '<script type="application/ld+json">\n' + JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }) + '\n</script>' : '';
}

const FACTS = JSON.parse(read('scripts/clip-facts.json'));
function clips(srcs) {
  return `<div class="clip-grid">
${srcs.map(src => {
    const c = FACTS[src]; if (!c) throw new Error('no facts for clip ' + src);
    const poster = src.replace('.mp4', '-poster.jpg'); if (!fs.existsSync(path.join(ROOT, poster))) throw new Error('no poster ' + poster);
    const page = c.page && c.page.replace('https://julieschatzmusic.com', '');
    return `        <figure>
          <video controls playsinline preload="none" controlslist="nodownload noremoteplayback" disablepictureinpicture poster="${poster}" aria-label="${esc(c.alt)}"><source src="${src}" type="video/mp4"></video>
          <figcaption>${page ? `<a href="${page}">${esc(c.title)}</a>` : esc(c.title)}</figcaption>
        </figure>`;
  }).join('\n')}
        </div>`;
}

const CARDS = [
  ['walking-down-the-aisle-song-finder', 'bride-entrance-solo-violin', 'Walking down the aisle'],
  ['recessional-song-finder', 'candlewood-inn-ceremony-on-the-lawn', 'The recessional'],
  ['first-dance-song-finder', 'cocktail-hour-terrace-sunset', 'First dance'],
  ['parent-dance-song-finder', 'black-grand-piano-portrait', 'Parent dances'],
  ['father-daughter-dance-songs', 'steinway-midtown-at-dusk', 'Father-daughter dance songs'],
  ['mother-son-dance-songs', 'the-grand-before-the-ceremony', 'Mother-son dance songs'],
];
function cardImg(photo) {
  const f = figure(photo), at = n => (f.match(new RegExp('<img[^>]* ' + n + '="([^"]*)"')) || [])[1];
  return `<img data-protect src="${at('src')}" srcset="${at('srcset')}" sizes="(max-width:760px) 46vw, 280px" alt="${at('alt')}" width="480" height="600" loading="lazy" decoding="async">`;
}
function more(current) {
  const order = CARDS.filter(c => c[0] !== current).slice(0, 4);
  return `<section class="mp-related" aria-labelledby="more-h">
      <h2 id="more-h">More song finders</h2>
      <div class="mp-related__grid">
${order.map(([slug, photo, label]) => `        <a href="/${slug}/">${cardImg(photo)}<span>${label}</span></a>`).join('\n')}
      </div>
    </section>`;
}
const crumbs = name => `<nav class="mp-crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span>${name ? `<a href="/wedding-song-finder/">Song finders</a><span aria-hidden="true">/</span><span aria-current="page">${name}</span>` : '<span aria-current="page">Song finders</span>'}</nav>`;

module.exports = { ROOT, esc, NAV, FOOTER, DRAWER, HEAD, SCRIPTS, figure, media, preload, photoLd, clips, cardImg, more, crumbs, FINDERS };
