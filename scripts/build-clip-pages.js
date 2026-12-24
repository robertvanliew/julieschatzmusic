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

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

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
<meta property="og:image" content="${SITE}${clip.poster}">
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
<meta name="twitter:image" content="${SITE}${clip.poster}">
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
        <p><a href="/#inquire" class="cta-primary" style="text-decoration:none">Check your date</a></p>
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
