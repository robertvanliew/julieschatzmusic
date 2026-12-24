// Builds one page per featured clip at /videos/<slug>/index.html.
// The nav, footer and base styles come from the-met-nyc.html, so the clip pages
// stay in step with the event page. Rerun after editing the CLIPS list:
//   node scripts/build-clip-pages.js
// Only clips with a real story get a page. Titles must match the VideoObject
// "name" used for the same clip on the event page.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://julieschatzmusic.com';

const MET_FACTS = [
  ['Party', "Baron Capital's holiday party"],
  ['When', 'December 16, 2026'],
  ['Where', 'The Charles Engelhard Court in the American Wing of The Metropolitan Museum of Art, 1000 Fifth Avenue'],
  ['On violin', 'Julie Schatz, walking the room'],
  ['At the decks', 'DJ DX, beneath the Tiffany loggia'],
  ['Booked by', 'Scarlett Entertainment'],
];

const CLIPS = [
  {
    slug: 'met-violin-at-the-reflecting-pool',
    short: 'At the reflecting pool',
    title: "Julie Schatz, violinist, at the reflecting pool during Baron Capital's holiday party at The Met",
    pageTitle: "Violinist at The Met's reflecting pool (video) | Julie Schatz",
    h1: 'Violin at the reflecting pool, The Met',
    metaDesc: "Watch Julie Schatz play violin at the edge of the reflecting pool in The Met's Charles Engelhard Court, at Baron Capital's holiday party on December 16, 2026.",
    desc: "Julie Schatz plays violin right beside the reflecting pool in the Charles Engelhard Court at The Metropolitan Museum of Art, with sculptures and the party's tables behind her, at Baron Capital's holiday party on December 16, 2026.",
    video: '/assets/met/met-engelhard-court-julie-schatz-violin.mp4',
    poster: '/assets/met/met-engelhard-court-julie-schatz-violin-poster.jpg',
    seconds: 23,
    story: [
      "This is the water's edge in the Charles Engelhard Court, the skylit hall of sculpture inside The Met's American Wing. Julie stands at the pool with her violin, and the marble and bronze figures and the party's tables are right behind her.",
      "DJ DX was at the decks on the far side of the water, beneath the Tiffany loggia, so the court heard violin from one side and the mix from the other. Scarlett Entertainment booked the two of them for Baron Capital's holiday party on December 16, 2026.",
    ],
  },
  {
    slug: 'met-violin-among-the-guests',
    short: 'Among the guests',
    title: "Julie Schatz, violinist, playing among the guests at Baron Capital's holiday party at The Met",
    pageTitle: 'Violinist walking the room at The Met (video) | Julie Schatz',
    h1: 'Walking the room with a violin at The Met',
    metaDesc: "Watch Julie Schatz walk The Met's Charles Engelhard Court with her violin, playing for guests at their tables at Baron Capital's holiday party, December 16, 2026.",
    desc: "Julie Schatz walks the Charles Engelhard Court at The Metropolitan Museum of Art with her violin, playing for guests at their tables during Baron Capital's holiday party on December 16, 2026.",
    video: '/assets/met/met-engelhard-court-party-under-diana.mp4',
    poster: '/assets/met/met-engelhard-court-party-under-diana-poster.jpg',
    seconds: 30,
    story: [
      'A sculpture court has no stage to play from, so Julie took the violin to the guests. In this clip she walks from the pool toward the tables of the Charles Engelhard Court, playing for people where they sat.',
      "DJ DX kept the music going from the decks beneath the Tiffany loggia. The night was Baron Capital's holiday party, December 16, 2026, and Scarlett Entertainment made the booking.",
    ],
  },
];

// Julie's own videos: one page each, plus the video archive at /videos/.
const OWN = require('./site-videos.js');
const PUBLISHED = '2026-12-24T12:00:00-05:00';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const nice = (d) => { if (!d) return ''; const [y, m, day] = d.split('-'); return !m ? y : !day ? `${MONTHS[m - 1]} ${y}` : `${MONTHS[m - 1]} ${+day}, ${y}`; };
for (const c of OWN.concat(OWN.EXTRAS)) {
  c.video = `/assets/videos/${c.slug}.mp4`;
  c.poster = `/assets/videos/${c.slug}-poster.jpg`;
  c.seconds = Math.floor(+require('child_process').execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(ROOT, c.video)], { encoding: 'utf8' }));
  [c.w, c.h] = c.wide ? [1920, 1080] : c.small ? [720, 1280] : [1080, 1920];
}
for (const c of CLIPS.concat(OWN)) c.share = c.poster.replace('-poster.jpg', '-share.jpg'); // 1200 x 630 link preview, made by build-share-cards.js
const shareBtn = (c, own) => `<button type="button" class="ms-btn" data-share data-share-kind="video" data-share-url="/videos/${c.slug}/" data-share-title="${esc(c.title)}" data-share-image="${c.poster}"${own ? '' : ' data-share-own="false"'} aria-expanded="false" hidden>Share</button>`;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The structured data for one of Julie's videos, shared with the pages that show it.
function videoObject(c) {
  const url = OWN.includes(c) ? `${SITE}/videos/${c.slug}/` : '';
  return {
    '@type': 'VideoObject', ...(url && { '@id': `${url}#video` }), name: c.title, description: c.desc,
    contentUrl: SITE + c.video, thumbnailUrl: SITE + c.poster, uploadDate: PUBLISHED, ...(c.date && { dateCreated: c.date }),
    duration: `PT${c.seconds}S`, width: c.w, height: c.h, inLanguage: 'en', isFamilyFriendly: true, ...(url && { url }),
    ...(c.place && { contentLocation: { '@type': 'Place', name: c.place.name, address: { '@type': 'PostalAddress', addressLocality: c.place.city, addressRegion: c.place.region, addressCountry: 'US' } } }),
    actor: [{ '@type': 'Person', '@id': `${SITE}/#julie`, name: 'Julie Schatz', url: `${SITE}/` }].concat(c.guest || []),
    publisher: { '@id': `${SITE}/#business` }, creditText: 'Julie Schatz', copyrightNotice: '© Julie Schatz. All rights reserved.',
    copyrightHolder: { '@type': 'Person', '@id': `${SITE}/#julie`, name: 'Julie Schatz', url: `${SITE}/` },
    creator: { '@type': 'Person', '@id': `${SITE}/#julie`, name: 'Julie Schatz', url: `${SITE}/` },
    license: `${SITE}/photo-licensing/`, acquireLicensePage: `${SITE}/photo-licensing/#request`,
  };
}

const VIDEO_CSS = `<link rel="stylesheet" href="/assets/css/photo-viewer.css">
<link rel="stylesheet" href="/assets/css/inner-page.css">
<link rel="stylesheet" href="/assets/css/clip-player.css">
<link rel="stylesheet" href="/assets/css/video-pages.css">
`;
function headFor(o) {
  return `<title>${esc(o.pageTitle)}</title>
<meta name="description" content="${esc(o.metaDesc)}">
<meta name="robots" content="index, follow, max-image-preview:large, max-video-preview:-1, max-snippet:-1">
<link rel="canonical" href="${o.url}">
<meta property="og:type" content="${o.clip ? 'video.other' : 'website'}">
<meta property="og:title" content="${esc(o.pageTitle)}">
<meta property="og:description" content="${esc(o.metaDesc)}">
<meta property="og:url" content="${o.url}">
<meta property="og:image" content="${SITE}${o.share}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(o.alt)}">
${o.clip ? `<meta property="og:video" content="${SITE}${o.clip.video}">
<meta property="og:video:secure_url" content="${SITE}${o.clip.video}">
<meta property="og:video:type" content="video/mp4">
<meta property="og:video:width" content="${o.clip.w}">
<meta property="og:video:height" content="${o.clip.h}">
<meta property="video:duration" content="${o.clip.seconds}">
` : ''}<meta property="og:site_name" content="Julie Schatz Music">
<meta property="og:locale" content="en_US">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(o.pageTitle)}">
<meta name="twitter:description" content="${esc(o.metaDesc)}">
<meta name="twitter:image" content="${SITE}${o.share}">
<meta name="twitter:image:alt" content="${esc(o.alt)}">
<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
<link rel="icon" type="image/png" sizes="48x48" href="/assets/favicon-48.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
${o.clip ? `<link rel="preload" as="image" href="${o.poster}" fetchpriority="high">\n` : ''}
<script type="application/ld+json">
${JSON.stringify({ '@context': 'https://schema.org', '@graph': o.graph }, null, 2)}
</script>
`;
}
function frame(tpl, head, main) {
  const at = (s) => { const i = tpl.indexOf(s); if (i < 0) throw new Error('template changed: ' + s); return i; };
  const end = at('</main>') + '</main>'.length;
  return tpl.slice(0, at('<title>')) + head + '\n' + tpl.slice(at('<link rel="preconnect" href="https://fonts.googleapis.com"'), at('<style>\n.lic-rules')) + VIDEO_CSS + tpl.slice(at('</head>'), at('<main class="region-main">')) + main + tpl.slice(end).replace('</body>', '<script src="/assets/js/clip-player.js" defer></script>\n</body>');
}
const crumbs = (list) => ({ '@type': 'BreadcrumbList', itemListElement: list.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
const tile = (c) => `<li><a href="/videos/${c.slug}/"><img src="${c.poster}" alt="${esc(c.alt || c.title)}" width="${c.w || 720}" height="${c.h || 1280}" loading="lazy" decoding="async"><span>${esc(c.h1)}</span></a></li>`;

function buildOwn(c, tpl) {
  const url = `${SITE}/videos/${c.slug}/`;
  const more = OWN.filter((x) => x !== c && x.group === c.group).concat(OWN.filter((x) => x !== c && x.group !== c.group)).slice(0, 4);
  const facts = [['Who', c.who], ['What', c.what], ['When', nice(c.date)], ['Where', c.where], ['Length', `${c.seconds} seconds`], ['Credit', 'Julie Schatz'], ['Rights', '© Julie Schatz. All rights reserved.']].filter(([, v]) => v);
  const main = `<main class="region-main clip-main vid">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/videos/">Videos</a><span aria-hidden="true">/</span><span aria-current="page">${esc(c.short)}</span></nav>
    <h1>${esc(c.h1)}</h1>
    <div class="vid-layout${c.wide ? ' vid-layout--wide' : ''}">
      <figure class="clip-figure">
        <video controls playsinline preload="metadata" poster="${c.poster}" width="${c.w}" height="${c.h}" aria-label="${esc(c.alt)}" controlslist="nodownload noremoteplayback" disablepictureinpicture><source src="${c.video}" type="video/mp4"></video>
      </figure>
      <div class="vid-text">
${c.story.map((p) => `        <p>${esc(p)}</p>`).join('\n')}
        <dl class="vid-facts" aria-label="Video information">
${facts.map(([k, v]) => `          <div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('\n')}
        </dl>
        <p class="vid-actions"><a href="/#inquire" class="cta-primary" style="text-decoration:none">Check your date</a>${shareBtn(c, true)}<a href="/photo-licensing/#request">Request a license</a></p>
      </div>
    </div>

    <h2>Plan something like this</h2>
    <ul class="page-links">
${c.links.map((k) => `      <li><a href="${OWN.PAGES[k][0]}">${esc(OWN.PAGES[k][1])}</a></li>`).join('\n')}
    </ul>

    <h2>More videos</h2>
    <ul class="vid-grid">
${more.map((x) => '      ' + tile(x)).join('\n')}
    </ul>
    <p><a href="/videos/">See every video</a></p>
  </main>`;
  const graph = [{ ...videoObject(c), mainEntityOfPage: url }, { '@type': 'WebPage', '@id': url, url, name: c.h1, description: c.metaDesc, datePublished: PUBLISHED, dateModified: PUBLISHED, mainEntity: { '@id': `${url}#video` }, isPartOf: { '@id': `${SITE}/#website` } }, crumbs([['Home', SITE + '/'], ['Videos', SITE + '/videos/'], [c.short, url]])];
  return frame(tpl, headFor({ ...c, url, graph, clip: c }), main);
}

function buildHub(tpl) {
  const url = `${SITE}/videos/`;
  const met = CLIPS.map((c) => ({ ...c, group: 'The Metropolitan Museum of Art' }));
  const all = OWN.concat(met);
  const groups = [...new Set(all.map((c) => c.group))];
  const main = `<main class="region-main clip-main vid">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span aria-current="page">Videos</span></nav>
    <h1>Live videos of Julie Schatz</h1>
    <p class="vid-lead">Violin, piano, vocals and DJ sets, filmed at real weddings, cocktail hours, company parties and club nights in New York, New Jersey and Connecticut. Each video has its own page with who, what, when and where.</p>
    <p class="vid-actions"><a href="/#inquire" class="cta-primary" style="text-decoration:none">Check your date</a><a href="/photos/">Photo archive</a></p>
${groups.map((g) => `
    <h2>${esc(g)}</h2>
    <ul class="vid-grid">
${all.filter((c) => c.group === g).map((c) => '      ' + tile(c)).join('\n')}
    </ul>`).join('\n')}
  </main>`;
  const o = { pageTitle: 'Live Violin, Piano & DJ Videos | Julie Schatz', metaDesc: 'Watch Julie Schatz live: wedding ceremony violin, electric violin, singing piano and DJ sets at real events across New York, New Jersey and Connecticut.', url, poster: OWN[0].poster, share: OWN[0].share, alt: OWN[0].alt };
  o.graph = [{ '@type': 'CollectionPage', '@id': url, url, name: 'Live videos of Julie Schatz', description: o.metaDesc, datePublished: PUBLISHED, dateModified: PUBLISHED, about: { '@id': `${SITE}/#julie` }, mainEntity: { '@type': 'ItemList', numberOfItems: all.length, itemListElement: all.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.h1, url: `${SITE}/videos/${c.slug}/` })) } }, crumbs([['Home', SITE + '/'], ['Videos', url]])];
  return frame(tpl, headFor(o), main).replace('<script src="/assets/js/clip-player.js" defer></script>\n', '');
}

function build(clip, tpl) {
  const url = `${SITE}/videos/${clip.slug}/`;
  const others = CLIPS.filter((c) => c !== clip);
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'VideoObject',
        '@id': `${url}#video`,
        name: clip.title,
        description: clip.desc,
        contentUrl: SITE + clip.video,
        thumbnailUrl: SITE + clip.poster,
        uploadDate: '2026-12-17T12:00:00-05:00',
        duration: `PT${clip.seconds}S`,
        width: 720,
        height: 1280,
        url,
        mainEntityOfPage: url,
        about: { '@id': `${SITE}/the-met-nyc/#event` },
        actor: { '@type': 'Person', '@id': `${SITE}/#julie`, name: 'Julie Schatz' },
        creditText: 'DJ DX',
        copyrightNotice: '© 2026 DJ DX. All rights reserved.',
        copyrightHolder: { '@type': 'Person', name: 'DJ DX', url: 'https://djdxmusic.com/' },
        creator: { '@type': 'Person', name: 'DJ DX', url: 'https://djdxmusic.com/' },
        license: `${SITE}/photo-licensing/#the-met`,
        acquireLicensePage: `${SITE}/photo-licensing/#the-met`,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'The Met', item: `${SITE}/the-met-nyc/` },
          { '@type': 'ListItem', position: 3, name: clip.short, item: url },
        ],
      },
    ],
  };

  const head = `<title>${esc(clip.pageTitle)}</title>
<meta name="description" content="${esc(clip.metaDesc)}">
<meta name="robots" content="index, follow, max-image-preview:large, max-video-preview:-1">
<link rel="canonical" href="${url}">
<meta property="og:type" content="video.other">
<meta property="og:title" content="${esc(clip.pageTitle)}">
<meta property="og:description" content="${esc(clip.metaDesc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}${clip.share}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(clip.title)}">
<meta property="og:video" content="${SITE}${clip.video}">
<meta property="og:video:secure_url" content="${SITE}${clip.video}">
<meta property="og:video:type" content="video/mp4">
<meta property="og:video:width" content="720">
<meta property="og:video:height" content="1280">
<meta property="og:site_name" content="Julie Schatz Music">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(clip.pageTitle)}">
<meta name="twitter:description" content="${esc(clip.metaDesc)}">
<meta name="twitter:image" content="${SITE}${clip.share}">
<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
<link rel="icon" type="image/png" sizes="48x48" href="/assets/favicon-48.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">

<script type="application/ld+json">
${JSON.stringify(graph, null, 2)}
</script>
`;

  const facts = MET_FACTS.concat([['Clip', `${clip.seconds} seconds, filmed by DJ DX`]])
    .map(([k, v]) => `        <div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('\n');

  const main = `<main class="region-main clip-main">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/the-met-nyc/">The Met</a><span aria-hidden="true">/</span><span aria-current="page">${esc(clip.short)}</span></nav>
    <h1>${esc(clip.h1)}</h1>
    <div class="clip-layout">
      <figure class="clip-figure">
        <video controls playsinline preload="metadata" poster="${clip.poster}" width="720" height="1280" aria-label="${esc(clip.title)}" controlslist="nodownload noremoteplayback" disablepictureinpicture><source src="${clip.video}" type="video/mp4"></video>
        <figcaption>${clip.seconds} seconds. Video: DJ DX</figcaption>
      </figure>
      <div class="clip-text">
${clip.story.map((p) => `        <p>${esc(p)}</p>`).join('\n')}
        <p class="clip-actions"><a href="/#inquire" class="cta-primary" style="text-decoration:none">Check your date</a>${shareBtn(clip, false)}</p>
      </div>
    </div>

    <h2>The event</h2>
    <dl class="facts">
${facts}
    </dl>

    <h2>More clips</h2>
    <ul class="page-links">
${others.map((c) => `      <li><a href="/videos/${c.slug}/">${esc(c.h1)}</a></li>`).join('\n')}
      <li><a href="/the-met-nyc/">The whole night at The Met</a></li>
      <li><a href="/#highlights">Performance highlights</a></li>
      <li><a href="/corporate-events/holiday-parties/">Corporate holiday parties</a></li>
    </ul>
  </main>`;

  const css = `<link rel="stylesheet" href="/assets/css/photo-viewer.css">
<style>
.clip-main h1 { font-size:clamp(36px, 4.6vw, 56px) !important; }
.clip-layout { display:grid; grid-template-columns:minmax(0, 360px) minmax(0, 1fr); gap:40px; align-items:start; margin:8px 0 8px; }
.clip-figure { margin:0; min-width:0; }
.clip-figure video { display:block; width:100%; height:auto; aspect-ratio:9/16; max-height:78vh; object-fit:cover; border-radius:12px; border:1px solid var(--hairline); background:#0b0714; }
.clip-text p:first-child { margin-top:0; }
@media (max-width:760px) { .clip-layout { grid-template-columns:minmax(0, 1fr); gap:24px; } .clip-figure video { max-height:none; max-width:420px; margin:0 auto; } }
</style>
<link rel="stylesheet" href="/assets/css/inner-page.css">
<link rel="stylesheet" href="/assets/css/clip-player.css">
`;

  const iTitle = tpl.indexOf('<title>');
  const iFonts = tpl.indexOf('<link rel="preconnect" href="https://fonts.googleapis.com"');
  const iPageCss = tpl.indexOf('<style>\n.lic-rules');
  const iHeadEnd = tpl.indexOf('</head>');
  const iMain = tpl.indexOf('<main class="region-main">');
  const iMainEnd = tpl.indexOf('</main>') + '</main>'.length;
  if ([iTitle, iFonts, iPageCss, iHeadEnd, iMain, iMainEnd].some((i) => i < 0) || iPageCss < iFonts) throw new Error('template changed');

  return tpl.slice(0, iTitle) + head + '\n' + tpl.slice(iFonts, iPageCss) + css + tpl.slice(iHeadEnd, iMain) + main + tpl.slice(iMainEnd).replace('</body>', '<script src="/assets/js/clip-player.js" defer></script>\n</body>');
}

const tpl = fs.readFileSync(path.join(ROOT, 'photo-licensing.html'), 'utf8').replace(/\r\n/g, '\n');
for (const clip of CLIPS) {
  const dir = path.join(ROOT, 'videos', clip.slug);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of [clip.video, clip.poster]) if (!fs.existsSync(path.join(ROOT, f))) throw new Error('missing ' + f);
  fs.writeFileSync(path.join(dir, 'index.html'), build(clip, tpl));
  console.log('wrote videos/' + clip.slug + '/index.html');
}
for (const c of OWN) {
  fs.mkdirSync(path.join(ROOT, 'videos', c.slug), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'videos', c.slug, 'index.html'), buildOwn(c, tpl));
}
fs.writeFileSync(path.join(ROOT, 'videos', 'index.html'), buildHub(tpl));
console.log(`wrote /videos/ and ${OWN.length} video pages`);

// Who, what, when and where for the player (build-clip-waves.js reads this file).
const FACTS = path.join(__dirname, 'clip-facts.json');
const known = JSON.parse(fs.readFileSync(FACTS, 'utf8'));
for (const c of OWN.concat(OWN.EXTRAS)) known[c.video] = { title: c.h1, alt: c.alt + '.', who: c.who, what: c.what, ...(c.date && { when: nice(c.date) }), ...(c.where && { where: c.where }), by: 'Julie Schatz', ...(OWN.includes(c) && { page: `/videos/${c.slug}/` }) };
for (const c of CLIPS) if (known[c.video]) known[c.video].page = `/videos/${c.slug}/`; // where Share points
fs.writeFileSync(FACTS, '{\n' + Object.entries(known).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}\n');
module.exports = { videoObject, OWN, CLIPS };
