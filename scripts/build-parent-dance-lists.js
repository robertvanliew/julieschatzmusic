// Builds the two list-first parent dance pages:
//   father-daughter-dance-songs.html  -> /father-daughter-dance-songs/
//   mother-son-dance-songs.html       -> /mother-son-dance-songs/
// Every song is rendered into the HTML (crawlable) and into ItemList JSON-LD.
// The "Julie plays this live" badge comes from assets/data/repertoire.json,
// so it is only shown for songs she actually has in her repertoire.
// Re-run after editing:  node scripts/build-parent-dance-lists.js
// Rules: real songs only, credited artist, year of that recording.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SITE = 'https://julieschatzmusic.com';
const MODIFIED = '2026-12-17';

const rep = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/repertoire.json'), 'utf8'));
const norm = s => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const LIVE = new Set(rep.songs.map(s => norm(s.title)));
const REP_COUNT = rep.count;

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// [title, artist, year, why, note?]
const PAGES = {
  'father-daughter': {
    file: 'father-daughter-dance-songs.html',
    slug: 'father-daughter-dance-songs',
    kicker: 'Father–Daughter Dance',
    title: 'Father-Daughter Dance Songs: {N} Best, Classic to Country',
    h1: 'Father-daughter dance songs.',
    sub: 'The classics, the country tearjerkers, the upbeat ones that turn into a party, and the songs for a dad who is not there. Grouped so you can find your lane fast.',
    desc: 'The best father-daughter dance songs, grouped by style: classic, country, soul, upbeat and modern, plus tribute songs. Every song a NYC wedding violinist can play live.',
    ogTitle: 'Father-Daughter Dance Songs — Classic, Country, Upbeat & Modern',
    crumb: 'Father-Daughter Dance Songs',
    other: { href: '/mother-son-dance-songs/', label: 'Mother-son dance songs' },
    sections: [
      { id: 'classic', h2: 'Classic father-daughter dance songs', intro: 'The songs every generation in the room knows. Safe, warm, and they never date.', songs: [
        ['My Girl', 'The Temptations', 1964, 'The most-loved father-daughter song of the Motown era. Bright, sweet, and the whole room sings the chorus.'],
        ['Unforgettable', 'Nat King Cole', 1951, 'Tender without being heavy. Grandparents know every word.'],
        ['What a Wonderful World', 'Louis Armstrong', 1967, 'The gentlest song on this page. Works for any dad, at any age.'],
        ['The Way You Look Tonight', 'Frank Sinatra', 1964, 'For the dad who loves the standards. Plays as tender, not tearful.'],
        ['Daddy\'s Little Girl', 'The Mills Brothers', 1950, 'Written for exactly this moment, seventy years before Instagram.'],
        ['In My Life', 'The Beatles', 1965, 'Two and a half minutes of dignified emotion. Short enough to need no fade.'],
        ['Moon River', 'Henry Mancini', 1961, 'Under-picked and ideal. Nostalgic, short, and beautiful on solo violin.'],
        ['Stand By Me', 'Ben E. King', 1961, 'The most universally loved song on the list. Nobody has ever regretted it.'],
        ['Through the Years', 'Kenny Rogers', 1981, 'A look back over a whole life together. Lands hard with a slideshow.'],
        ['You Are the Sunshine of My Life', 'Stevie Wonder', 1972, 'Light and happy. Good for a dad who would rather smile than cry.'],
      ] },
      { id: 'country', h2: 'Country father-daughter dance songs', intro: 'Country owns this moment. These are the songs written from the father\'s side.', songs: [
        ['My Wish', 'Rascal Flatts', 2006, 'The most-picked country father-daughter dance of the last twenty years.'],
        ['I Loved Her First', 'Heartland', 2006, 'Sung from the father to the groom. Devastating in the best way.'],
        ['Butterfly Kisses', 'Bob Carlisle', 1997, 'The original tearjerker. Pick it if you don\'t mind the whole room crying.'],
        ['My Little Girl', 'Tim McGraw', 2006, 'Less overplayed than Butterfly Kisses, with the same pull.'],
        ['Daddy Dance With Me', 'Krystal Keith', 2013, 'Written from the bride\'s side, by Toby Keith\'s daughter.'],
        ['Daddy\'s Hands', 'Holly Dunn', 1986, 'A daughter remembering what her father\'s hands did for her. Quietly huge.'],
        ['Humble and Kind', 'Tim McGraw', 2016, 'A values song, not a sad one. "Thank you for raising me right."'],
        ['I Hope You Dance', 'Lee Ann Womack', 2000, 'A blessing for the road ahead. Works for either parent dance.'],
        ['In My Daughter\'s Eyes', 'Martina McBride', 2003, 'A parent\'s view of a daughter. Often used when Mom and Dad share the dance.'],
        ['Godspeed (Sweet Dreams)', 'Dixie Chicks', 2002, 'A lullaby. Perfect when Dad used to sing you to sleep.'],
      ] },
      { id: 'soul', h2: 'Soul and R&B father-daughter dance songs', intro: 'Warm grooves for a dad who would rather sway than slow-dance.', songs: [
        ['Isn\'t She Lovely', 'Stevie Wonder', 1976, 'Stevie wrote it for his newborn daughter. Celebration, not sentiment.'],
        ['Lean on Me', 'Bill Withers', 1972, 'Gratitude for every time he showed up. The room joins in.'],
        ['Ribbon in the Sky', 'Stevie Wonder', 1982, 'One of Stevie\'s most tender songs. Beautiful on violin.'],
        ['Ain\'t No Mountain High Enough', 'Marvin Gaye & Tammi Terrell', 1967, 'Starts as a dance, ends as a party. Great for a dad with moves.'],
        ['Signed, Sealed, Delivered I\'m Yours', 'Stevie Wonder', 1970, 'Pure joy at a mid-tempo. Easy for any dad to dance to.'],
      ] },
      { id: 'upbeat', h2: 'Upbeat father-daughter dance songs', intro: 'For a dance that makes everyone laugh. Many couples start slow, then cut to one of these.', songs: [
        ['Sweet Child O\' Mine', 'Guns N\' Roses', 1987, 'The rock dad\'s pick. Instantly recognizable from the first riff.'],
        ['Brown Eyed Girl', 'Van Morrison', 1967, 'Easy, sunny, and every guest over forty is on their feet.'],
        ['Twist and Shout', 'The Beatles', 1963, 'The classic switch-up song for a surprise father-daughter mashup.'],
        ['September', 'Earth, Wind & Fire', 1978, 'Turns a slow dance into the first dance-floor peak of the night.'],
        ['Uptown Funk', 'Mark Ronson ft. Bruno Mars', 2014, 'The go-to for a rehearsed father-daughter routine.'],
      ] },
      { id: 'modern', h2: 'Modern father-daughter dance songs', intro: 'Newer songs for a younger dad, or a bride who wants her own era.', songs: [
        ['Daughters', 'John Mayer', 2003, 'Gentle acoustic guitar, and a lyric fathers actually feel.'],
        ['Never Grow Up', 'Taylor Swift', 2010, 'A parent\'s lullaby, sung from the daughter\'s side. Full tears.'],
        ['Cinderella', 'Steven Curtis Chapman', 2008, 'A father who promises to dance with his daughter while he can.'],
        ['Father and Daughter', 'Paul Simon', 2002, 'Warm, a little playful, and not overplayed.'],
        ['Lullabye (Goodnight, My Angel)', 'Billy Joel', 1993, 'Billy Joel wrote it for his daughter. Soft and timeless.'],
        ['Little Wonders', 'Rob Thomas', 2007, 'About the small moments that turn into the big ones.'],
        ['You\'ll Be in My Heart', 'Phil Collins', 1999, 'From Tarzan. For anyone who grew up with it.'],
      ] },
      { id: 'tribute', h2: 'Father-daughter dance songs for a dad who has passed', intro: 'If your father is not there, a tribute moment can still be the most meaningful part of the day. Some couples ask a brother, uncle or grandfather to dance; others play the song while everyone holds a quiet moment.', songs: [
        ['Dance With My Father', 'Luther Vandross', 2003, 'The song written for this exact loss. Luther wrote it about his own father.'],
        ['Dancing in the Sky', 'Dani and Lizzy', 2015, 'Gentle and hopeful rather than heavy.'],
        ['Forever Young', 'Bob Dylan', 1974, 'A blessing more than a goodbye. Lovely played instrumentally.'],
      ] },
    ],
    faq: [
      ['What is the most popular father-daughter dance song?', 'My Girl (The Temptations), My Wish (Rascal Flatts), Butterfly Kisses (Bob Carlisle), I Loved Her First (Heartland) and Isn\'t She Lovely (Stevie Wonder) are the most-requested father-daughter dance songs. My Girl is the safe all-ages pick; the country songs are the tearjerkers.'],
      ['What is a good upbeat father-daughter dance song?', 'Brown Eyed Girl, September, Sweet Child O\' Mine, Ain\'t No Mountain High Enough and Uptown Funk all keep the energy up. A popular move is to start with a slow song for 60 seconds and then cut to an upbeat one for a surprise.'],
      ['What are the best country father-daughter dance songs?', 'My Wish (Rascal Flatts), I Loved Her First (Heartland), Butterfly Kisses (Bob Carlisle), My Little Girl (Tim McGraw), Daddy Dance With Me (Krystal Keith) and Daddy\'s Hands (Holly Dunn).'],
      ['How long should a father-daughter dance be?', 'Most run 90 seconds to 2 minutes 30. Past three minutes, the moment starts to stall. A live violinist can arrange the song to end exactly where you want it, instead of fading out mid-chorus.'],
      ['What song do you use if your father has passed away?', 'Dance With My Father (Luther Vandross) is the most common tribute song. Many brides choose a song that meant something to their dad instead, or invite a brother, uncle or grandfather to dance. Played instrumentally on violin, a tribute song carries the feeling without the lyrics.'],
      ['Can the father-daughter dance be played live on violin?', 'Yes. Julie Schatz plays ' + '{{LIVE_COUNT}}' + ' of the songs on this page live, and she can learn others outside her ' + REP_COUNT + '-song repertoire for +$200 per song with at least six weeks\' notice.'],
    ],
  },
  'mother-son': {
    file: 'mother-son-dance-songs.html',
    slug: 'mother-son-dance-songs',
    kicker: 'Mother–Son Dance',
    title: 'Mother-Son Dance Songs: {N} Best, Classic to Upbeat',
    h1: 'Mother-son dance songs.',
    sub: 'The songs that say thank you, the ones that make her cry, and the upbeat ones that turn the dance into a show. Grouped so you can find your lane fast.',
    desc: 'The best mother-son dance songs, grouped by style: classic, country, soul, upbeat and modern, plus tribute songs. Every song a NYC wedding violinist can play live.',
    ogTitle: 'Mother-Son Dance Songs — Classic, Country, Upbeat & Modern',
    crumb: 'Mother-Son Dance Songs',
    other: { href: '/father-daughter-dance-songs/', label: 'Father-daughter dance songs' },
    sections: [
      { id: 'classic', h2: 'Classic mother-son dance songs', intro: 'Timeless picks that every generation in the room knows.', songs: [
        ['Simple Man', 'Lynyrd Skynyrd', 1973, 'The default mother-son dance for a reason. A mother\'s advice to her son, set to music.'],
        ['What a Wonderful World', 'Louis Armstrong', 1967, 'Warm and gentle, and it works for any mother at any age.'],
        ['Stand By Me', 'Ben E. King', 1961, 'Universally loved. Nobody has ever regretted it.'],
        ['In My Life', 'The Beatles', 1965, 'Short, dignified, and it never feels forced.'],
        ['Forever Young', 'Bob Dylan', 1974, 'A blessing from parent to child. Handles complicated families gracefully.'],
        ['Wind Beneath My Wings', 'Bette Midler', 1988, 'The big thank-you song. Pick it if Mom carried the family.'],
        ['The Times of Your Life', 'Paul Anka', 1975, 'Built for a slideshow of baby photos.'],
        ['Let It Be', 'The Beatles', 1970, 'Calm and comforting. Lovely on solo violin.'],
        ['Unforgettable', 'Nat King Cole', 1951, 'For a mom who loves the standards.'],
      ] },
      { id: 'country', h2: 'Country mother-son dance songs', intro: 'Country songs written about the people who raised us.', songs: [
        ['I Hope You Dance', 'Lee Ann Womack', 2000, 'A mother\'s blessing for the road ahead. Few dry eyes.'],
        ['Humble and Kind', 'Tim McGraw', 2016, 'Everything she taught you, in one song. Warm, not sad.'],
        ['My Wish', 'Rascal Flatts', 2006, 'Written for any parent. Works just as well for mother and son.'],
        ['Mother Like Mine', 'The Band Perry', 2010, 'A love letter to a mom who held it all together.'],
        ['Through the Years', 'Kenny Rogers', 1981, 'A look back over a whole life. Lands with a slideshow.'],
        ['You\'re Still the One', 'Shania Twain', 1998, 'Gratitude across generations. Gentle tempo, easy to dance to.'],
      ] },
      { id: 'soul', h2: 'Soul and R&B mother-son dance songs', intro: 'From the 90s R&B tearjerker to the Motown classics.', songs: [
        ['A Song for Mama', 'Boyz II Men', 1997, 'The tearjerker. The 90s ballad written for exactly this moment.'],
        ['I\'ll Be There', 'The Jackson 5', 1970, 'Mariah Carey\'s 1992 version is the wedding favorite. A promise, both ways.'],
        ['Lean on Me', 'Bill Withers', 1972, 'Thank you for every time she showed up. The room sings along.'],
        ['Because You Loved Me', 'Céline Dion', 1996, 'The big gratitude ballad. Soars on violin.'],
        ['Hey Mama', 'Kanye West', 2005, 'A son\'s thank-you to his mother. Upbeat and personal.'],
        ['You Raise Me Up', 'Josh Groban', 2003, 'Built to swell. Beautiful with live strings.'],
      ] },
      { id: 'upbeat', h2: 'Upbeat mother-son dance songs', intro: 'For a dance that gets the whole room laughing. Many sons start slow, then cut to one of these.', songs: [
        ['Ain\'t No Mountain High Enough', 'Marvin Gaye & Tammi Terrell', 1967, 'Starts as a dance, ends as a party.'],
        ['Mamma Mia', 'ABBA', 1975, 'The obvious pun, and it works. Moms love it.'],
        ['September', 'Earth, Wind & Fire', 1978, 'Turns the dance into the night\'s first floor-filler.'],
        ['Twist and Shout', 'The Beatles', 1963, 'The classic surprise switch for a mother-son mashup.'],
        ['Celebration', 'Kool & the Gang', 1980, 'Gets every aunt on the dance floor.'],
        ['Uptown Funk', 'Mark Ronson ft. Bruno Mars', 2014, 'The go-to for a rehearsed mother-son routine.'],
        ['Count on Me', 'Bruno Mars', 2010, 'Light and sweet, with a gentle bounce.'],
      ] },
      { id: 'modern', h2: 'Modern mother-son dance songs', intro: 'Newer songs for a younger mom, or a groom who wants his own era.', songs: [
        ['You\'ll Be in My Heart', 'Phil Collins', 1999, 'From Tarzan. The mother-son song for anyone who grew up with it.'],
        ['Landslide', 'Fleetwood Mac', 1975, 'About change and growing up. Handles complicated relationships well.'],
        ['Remember Me', 'Miguel ft. Natalia Lafourcade', 2017, 'From Coco. Tender, and it means something to a whole generation.'],
        ['Never Grow Up', 'Taylor Swift', 2010, 'Sung from a child\'s side to a parent. Full tears.'],
        ['Supermarket Flowers', 'Ed Sheeran', 2017, 'Heartbreaking. Best saved for a tribute moment.'],
      ] },
      { id: 'tribute', h2: 'Mother-son dance songs for a mom who has passed', intro: 'If your mother is not there, a tribute moment can still be the most meaningful part of the day. Some grooms dance with a grandmother, aunt or sister; others play the song while everyone holds a quiet moment.', songs: [
        ['Time to Say Goodbye', 'Andrea Bocelli & Sarah Brightman', 1996, 'A cinematic, wordless-feeling tribute when played on violin.'],
        ['The Prayer', 'Céline Dion & Andrea Bocelli', 1998, 'Reads as a prayer, not a wedding cue.'],
        ['Hallelujah', 'Leonard Cohen', 1984, 'Instrumentally, one of the most moving tributes there is.'],
      ] },
    ],
    faq: [
      ['What is the most popular mother-son dance song?', 'Simple Man (Lynyrd Skynyrd), A Song for Mama (Boyz II Men), I Hope You Dance (Lee Ann Womack), You\'ll Be in My Heart (Phil Collins) and What a Wonderful World (Louis Armstrong) are the most-requested mother-son dance songs. Simple Man is the safe default; A Song for Mama is the tearjerker.'],
      ['What is a good upbeat mother-son dance song?', 'Ain\'t No Mountain High Enough, Mamma Mia, September, Celebration and Uptown Funk all keep the energy up. A popular move is to start with a slow song for 60 seconds and then cut to an upbeat one for a surprise.'],
      ['What are the best country mother-son dance songs?', 'I Hope You Dance (Lee Ann Womack), Humble and Kind (Tim McGraw), My Wish (Rascal Flatts), Mother Like Mine (The Band Perry) and Through the Years (Kenny Rogers).'],
      ['How long should a mother-son dance be?', 'Most run 90 seconds to 2 minutes 30. Past three minutes, the moment starts to stall. A live violinist can arrange the song to end exactly where you want it, instead of fading out mid-chorus.'],
      ['What song do you use if your mother has passed away?', 'Many grooms choose a song that meant something to their mom and have it played instrumentally, or invite a grandmother, aunt or sister to dance. Supermarket Flowers (Ed Sheeran), Time to Say Goodbye and Hallelujah are common tribute choices.'],
      ['Can the mother-son dance be played live on violin?', 'Yes. Julie Schatz plays ' + '{{LIVE_COUNT}}' + ' of the songs on this page live, and she can learn others outside her ' + REP_COUNT + '-song repertoire for +$200 per song with at least six weeks\' notice.'],
    ],
  },
};

function build(key) {
  const p = PAGES[key];
  const url = SITE + '/' + p.slug + '/';
  // drop placeholder rows marked 'skip'
  p.sections.forEach(s => { s.songs = s.songs.filter(r => r[4] !== 'skip'); });
  const all = [];
  p.sections.forEach(s => s.songs.forEach(r => all.push(r)));
  const titles = all.map(r => norm(r[0]));
  const dup = titles.filter((t, i) => titles.indexOf(t) !== i);
  if (dup.length) throw new Error(key + ': duplicate songs ' + dup.join(', '));
  const liveCount = all.filter(r => LIVE.has(norm(r[0]))).length;
  p.title = p.title.replace('{N}', all.length);
  const faq = p.faq.map(([q, a]) => [q, a.replace('{{LIVE_COUNT}}', liveCount)]);

  let n = 0;
  const sectionsHtml = p.sections.map(s => {
    const rows = s.songs.map(([title, artist, year, why]) => {
      n++;
      const live = LIVE.has(norm(title));
      return `
        <li class="song${live ? ' is-live' : ''}" data-live="${live ? 1 : 0}">
          <span class="song-n" aria-hidden="true">${String(n).padStart(2, '0')}</span>
          <div class="song-body">
            <h3>${esc(title)}</h3>
            <p class="song-by">${esc(artist)} · ${year}</p>
            <p class="song-why">${esc(why)}</p>
          </div>
          <div class="song-side">
            ${live ? '<span class="badge-live">Julie plays it live</span>' : '<span class="badge-learn">Can be arranged</span>'}
            <a class="song-ask" href="/#inquire?song=${encodeURIComponent(title)}" data-song="${esc(title)}">Ask for it live <span aria-hidden="true">→</span></a>
          </div>
        </li>`;
    }).join('');
    return `
    <section class="group" id="${s.id}" aria-labelledby="${s.id}-h">
      <h2 id="${s.id}-h">${esc(s.h2)}</h2>
      <p class="group-intro">${esc(s.intro)}</p>
      <ol class="songs" start="${n - s.songs.length + 1}">${rows}
      </ol>
    </section>`;
  }).join('\n');

  const chips = p.sections.map(s => `<a class="chip" href="#${s.id}">${esc(s.h2.replace(/ (father-daughter|mother-son) dance songs.*$/i, '').replace(/^(Father-daughter|Mother-son) dance songs for a (dad|mom) who has passed$/i, 'Tribute'))}</a>`).join('');

  const itemList = {
    '@context': 'https://schema.org', '@type': 'ItemList', name: p.crumb, url, numberOfItems: all.length,
    itemListElement: all.map((r, i) => ({ '@type': 'ListItem', position: i + 1,
      item: { '@type': 'MusicRecording', name: r[0], byArtist: { '@type': 'MusicGroup', name: r[1] }, datePublished: String(r[2]) } })),
  };
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
    { '@type': 'ListItem', position: 2, name: 'Wedding Song Finder', item: SITE + '/wedding-song-finder/' },
    { '@type': 'ListItem', position: 3, name: p.crumb, item: url } ] };
  const page = { '@context': 'https://schema.org', '@type': 'WebPage', name: p.title, url, dateModified: MODIFIED,
    author: { '@type': 'Person', name: 'Julie Schatz', url: SITE + '/' }, inLanguage: 'en' };
  const ld = o => '<script type="application/ld+json">\n' + JSON.stringify(o) + '\n</script>';

  const tpl = fs.readFileSync(path.join(ROOT, 'parent-dance-song-finder.html'), 'utf8');
  const nav = tpl.slice(tpl.indexOf('<nav class="site-nav finder-nav"'), tpl.indexOf('</nav>') + 6);
  const baseCss = tpl.slice(tpl.indexOf('<style>') + 7, tpl.indexOf('.quiz {'));
  const tailCss = tpl.slice(tpl.indexOf('.guide {'), tpl.indexOf('</style>'));

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-JWQF347KQ6"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-JWQF347KQ6');</script>

<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(p.ogTitle)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/assets/photos/julie-schatz-blacksteinway-nyc.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
${ld(page)}
${ld(crumbs)}
${ld(itemList)}
${ld(faqLd)}
<link rel="preconnect" href="https://fonts.googleapis.com" crossorigin>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;1,400&family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>${baseCss}
.hero .meta { margin-top: 18px; font-family: var(--sans); font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--ivory-faint); }
.hero .meta a { color: var(--ivory-soft); text-decoration: none; border-bottom: 1px solid var(--hairline); }
.hero .brm { display: none; }
.hero .meta a:hover { color: var(--gold); border-color: var(--gold); }
.toolbar { position: sticky; top: 0; z-index: 5; margin: 34px -20px 0; padding: 12px 20px; background: rgba(15,10,26,0.92); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); border-bottom: 1px solid var(--hairline); display: flex; align-items: center; gap: 10px; }
.chips { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; flex: 1; min-width: 0; -webkit-mask-image: linear-gradient(90deg, #000 88%, transparent); mask-image: linear-gradient(90deg, #000 88%, transparent); padding-right: 24px; }
.chips::-webkit-scrollbar { display: none; }
.chip { flex: 0 0 auto; padding: 8px 14px; border: 1px solid var(--hairline); border-radius: 999px; font-family: var(--sans); font-size: 12px; letter-spacing: 0.06em; color: var(--ivory-soft); text-decoration: none; white-space: nowrap; transition: border-color .15s, color .15s; }
.chip:hover, .chip:focus-visible { border-color: rgba(212,184,114,0.6); color: var(--ivory); }
.live-toggle { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 8px; font-family: var(--sans); font-size: 12px; color: var(--ivory-soft); cursor: pointer; padding: 8px 4px; white-space: nowrap; }
.live-toggle input { accent-color: #d4b872; width: 16px; height: 16px; }
.group { margin-top: 56px; scroll-margin-top: 70px; }
.group h2 { font-family: var(--serif-display); font-size: clamp(26px, 3.4vw, 36px); line-height: 1.15; letter-spacing: -0.01em; }
.group-intro { font-family: var(--serif-body); font-style: italic; font-size: 19px; color: var(--ivory-soft); margin: 8px 0 18px; max-width: 620px; line-height: 1.5; }
.songs { list-style: none; border-top: 1px solid var(--hairline); }
.song { display: grid; grid-template-columns: 52px 1fr auto; gap: 4px 18px; align-items: start; padding: 20px 0; border-bottom: 1px solid var(--hairline); }
.song[hidden] { display: none; }
.song-n { font-family: var(--serif-body); font-size: 30px; line-height: 1; color: rgba(212,184,114,0.55); font-variant-numeric: lining-nums tabular-nums; padding-top: 2px; }
.song h3 { font-family: var(--serif-display); font-weight: 400; font-size: 23px; line-height: 1.2; }
.song-by { font-family: var(--serif-body); font-style: italic; font-size: 17px; color: var(--ivory-soft); margin-top: 2px; }
.song-why { font-family: var(--serif-body); font-size: 17px; color: var(--ivory-dim); line-height: 1.5; margin-top: 6px; max-width: 520px; }
.song-side { display: flex; flex-direction: column; align-items: flex-end; gap: 10px; padding-top: 4px; }
.badge-live, .badge-learn { font-family: var(--sans); font-size: 10.5px; letter-spacing: 0.14em; text-transform: uppercase; white-space: nowrap; }
.badge-live { color: var(--gold); }
.badge-live::before { content: ""; display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--gold); margin-right: 7px; vertical-align: 1px; }
.badge-learn { color: var(--ivory-faint); }
.song-ask { font-family: var(--sans); font-size: 12px; font-weight: 600; letter-spacing: 0.06em; color: var(--violet-2); text-decoration: none; white-space: nowrap; padding: 6px 0; }
.song-ask:hover { color: var(--gold); }
.live-panel { margin: 64px 0 0; padding: 34px 30px; border: 1px solid rgba(212,184,114,0.35); border-radius: 14px; background: linear-gradient(160deg, rgba(123,44,191,0.16), rgba(15,10,26,0) 70%); display: grid; grid-template-columns: 1fr auto; gap: 18px 30px; align-items: center; }
.live-panel .k { font-family: var(--sans); font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--gold); }
.live-panel h2 { font-family: var(--serif-display); font-size: clamp(24px, 3vw, 32px); line-height: 1.2; margin: 6px 0 8px; }
.live-panel p { font-family: var(--serif-body); font-size: 18px; color: var(--ivory-dim); line-height: 1.55; }
.live-panel .actions { display: flex; flex-direction: column; gap: 10px; align-items: stretch; }
.btn-gold { display: inline-block; text-align: center; padding: 14px 22px; background: var(--gold); color: #1a1226; border-radius: 8px; font-family: var(--sans); font-weight: 600; font-size: 13px; letter-spacing: 0.08em; text-transform: uppercase; text-decoration: none; }
.btn-gold:hover { filter: brightness(1.08); }
.btn-line { display: inline-block; text-align: center; padding: 13px 20px; border: 1px solid var(--hairline); color: var(--ivory); border-radius: 8px; font-family: var(--sans); font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; text-decoration: none; }
.btn-line:hover { border-color: rgba(168,85,247,0.6); }
.quiz-card { margin-top: 28px; padding: 24px; text-align: center; background: rgba(212,184,114,0.06); border: 1px dashed rgba(212,184,114,0.35); border-radius: 12px; }
.quiz-card h2 { font-family: var(--serif-display); font-size: 22px; margin-bottom: 6px; }
.quiz-card p { font-family: var(--serif-body); font-size: 17px; color: var(--ivory-dim); margin-bottom: 14px; }
.quiz-card a { color: var(--gold); font-family: var(--sans); font-size: 13px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; text-decoration: none; }
.empty-note { font-family: var(--serif-body); font-style: italic; color: var(--ivory-faint); padding: 14px 0; }
@media (max-width: 620px) {
  .hero .meta { line-height: 1.8; }
  .hero .meta .x { display: none; }
  .hero .meta a { display: inline-block; margin-top: 6px; }
  .toolbar { margin: 26px -20px 0; flex-wrap: wrap; }
  .chips { flex-basis: 100%; }
  .hero .brm { display: inline; }
  .song { grid-template-columns: 38px 1fr; }
  .song-n { font-size: 24px; }
  .song h3 { font-size: 21px; }
  .song-side { grid-column: 2; flex-direction: row; align-items: center; justify-content: space-between; padding-top: 6px; }
  .live-panel { grid-template-columns: 1fr; padding: 26px 22px; }
}
${tailCss}</style>
<script src="/assets/js/lead-tracking.js" defer></script>
<link rel="stylesheet" href="/assets/css/nav-dropdown.css">
</head>
<body>
<div class="page">
  ${nav}

  <header class="hero">
    <div class="kicker">${esc(p.kicker)}</div>
    <h1>${esc(p.h1)}</h1>
    <p class="sub">${esc(p.sub)}</p>
    <p class="meta">${all.length} songs · ${liveCount} played live by Julie · Updated December 2026<span class="x"> ·</span> <br class="brm"><a href="${p.other.href}">${esc(p.other.label)}</a></p>
  </header>

  <div class="toolbar">
    <nav class="chips" aria-label="Jump to a style">${chips}</nav>
    <label class="live-toggle"><input type="checkbox" id="onlyLive"> Only songs Julie plays live</label>
  </div>
${sectionsHtml}

  <aside class="live-panel" aria-labelledby="live-h">
    <div>
      <div class="k">Make it live</div>
      <h2 id="live-h">Hear your song on violin.</h2>
      <p>Julie Schatz is a NYC wedding violinist with a ${REP_COUNT}-song repertoire. She can arrange your ${key === 'father-daughter' ? 'father-daughter' : 'mother-son'} dance to end exactly when you want, and play it right there on the dance floor.</p>
    </div>
    <div class="actions">
      <a class="btn-gold" href="/#inquire" data-cta="live-panel">Check your date</a>
      <a class="btn-line" href="/wedding-violinist-pricing/">See pricing</a>
    </div>
  </aside>

  <div class="quiz-card">
    <h2>Still deciding?</h2>
    <p>Answer five questions about your relationship and tone. Get three picks made for you.</p>
    <a href="/parent-dance-song-finder/">Take the parent dance quiz →</a>
  </div>

  <section class="faq">
    <h2>${key === 'father-daughter' ? 'Father-daughter' : 'Mother-son'} dance FAQ</h2>
${faq.map(([q, a]) => `    <details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
  </section>

  <footer class="site-footer">
    <p>${esc(p.crumb)} · <a href="${p.other.href}">${esc(p.other.label)}</a> · <a href="/parent-dance-song-finder/">Parent Dance Quiz</a> · <a href="/wedding-song-finder/">All Song Finders</a> · <a href="/">Julie Schatz Music</a></p>
    <p>Tel: <a href="tel:+16313659554">631·365·9554</a> &nbsp;·&nbsp; <a href="/#inquire">bookings@julieschatzmusic.com</a></p>
    <p class="footer-credit">Design, development &amp; SEO by <a href="https://robertvanliew.com" target="_blank" rel="noopener">Robert Van Liew</a></p>
    <p class="footer-legal">&copy; Julie Schatz Music LLC · All rights reserved</p>
  </footer>
</div>

<script>
(function () {
  var LIST = '${p.slug}';
  var box = document.getElementById('onlyLive');
  function apply() {
    var on = box.checked;
    document.querySelectorAll('.song').forEach(function (li) { li.hidden = on && li.getAttribute('data-live') !== '1'; });
    document.querySelectorAll('.group').forEach(function (g) {
      var shown = g.querySelectorAll('.song:not([hidden])').length;
      var note = g.querySelector('.empty-note');
      if (!shown && !note) { note = document.createElement('p'); note.className = 'empty-note'; note.textContent = 'Julie can arrange any song in this group. Ask when you check your date.'; g.appendChild(note); }
      if (note) note.hidden = !!shown;
    });
    if (typeof gtag === 'function') gtag('event', 'list_filter', { finder: LIST, live_only: on });
  }
  box.addEventListener('change', apply);
  document.querySelectorAll('.song-ask').forEach(function (a) {
    a.addEventListener('click', function () {
      if (typeof gtag === 'function') gtag('event', 'song_inquire_click', { finder: LIST, song: a.getAttribute('data-song') });
    });
  });
  document.querySelectorAll('.chip').forEach(function (a) {
    a.addEventListener('click', function () {
      if (typeof gtag === 'function') gtag('event', 'list_jump', { finder: LIST, section: a.getAttribute('href').slice(1) });
    });
  });
})();
</script>
<script src="/assets/js/global-inquire-cta.js" defer></script>
<script src="/assets/js/nav-dropdown.js" defer></script>
</body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, p.file), html);
  console.log(p.file + ': ' + all.length + ' songs, ' + liveCount + ' live');
}

build('father-daughter');
build('mother-son');
