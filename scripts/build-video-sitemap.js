// Writes <video:video> entries into sitemap.xml from each page's own
// VideoObject markup, so the sitemap and the pages never disagree.
//   node scripts/build-video-sitemap.js          rewrite sitemap.xml
//   node scripts/build-video-sitemap.js --check  report only, change nothing
// Safe to rerun: old video entries are removed first. Videos with no playable
// file or player URL (a TikTok link, for example) are skipped and listed.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://julieschatzmusic.com';
const CHECK = process.argv.includes('--check');
const VIDEO_NS = 'xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"';

const rewrites = {};
for (const r of JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).rewrites || []) rewrites[r.source] = r.destination;

function fileFor(urlPath) {
  const cands = [];
  if (rewrites[urlPath]) cands.push(rewrites[urlPath].replace(/^\//, ''));
  cands.push(urlPath.replace(/^\//, '') + 'index.html');
  if (urlPath !== '/') cands.push(urlPath.replace(/^\//, '').replace(/\/$/, '') + '.html');
  return cands.find((c) => fs.existsSync(path.join(ROOT, c)));
}

function videoObjects(html) {
  const out = [];
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  let m;
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (o && typeof o === 'object') {
      if (o['@type'] === 'VideoObject') out.push(o);
      Object.values(o).forEach(walk);
    }
  };
  while ((m = re.exec(html))) walk(JSON.parse(m[1]));
  return out;
}

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
function seconds(iso) {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || '');
  return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
}
const isFile = (u) => /\.(mp4|webm|mov|m4v)(\?|$)/i.test(u || '');

function entry(v, problems, where) {
  const thumb = Array.isArray(v.thumbnailUrl) ? v.thumbnailUrl[0] : v.thumbnailUrl;
  const content = isFile(v.contentUrl) ? v.contentUrl : '';
  const player = v.embedUrl || '';
  if (!content && !player) { problems.push(`skipped (no video file or player): "${v.name}" on ${where}`); return ''; }
  if (!thumb || !v.name || !v.description) { problems.push(`skipped (missing thumbnail, title or description): "${v.name}" on ${where}`); return ''; }
  const lines = [
    '    <video:video>',
    `      <video:thumbnail_loc>${xml(thumb)}</video:thumbnail_loc>`,
    `      <video:title>${xml(v.name)}</video:title>`,
    `      <video:description>${xml(v.description.slice(0, 2048))}</video:description>`,
  ];
  if (content) lines.push(`      <video:content_loc>${xml(content)}</video:content_loc>`);
  if (player) lines.push(`      <video:player_loc>${xml(player)}</video:player_loc>`);
  const d = seconds(v.duration);
  if (d) lines.push(`      <video:duration>${d}</video:duration>`);
  if (v.uploadDate) lines.push(`      <video:publication_date>${xml(v.uploadDate)}</video:publication_date>`);
  lines.push('    </video:video>');
  return lines.join('\n') + '\n';
}

let map = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8').replace(/\r\n/g, '\n');
map = map.replace(/ *<video:video>[\s\S]*?<\/video:video>\n/g, '');
if (!map.includes(VIDEO_NS)) map = map.replace('<urlset ', `<urlset ${VIDEO_NS} `);

const problems = [];
const covered = new Set();
let count = 0;
map = map.replace(/<url>\n\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>/g, (block, loc) => {
  const urlPath = loc.replace(SITE, '');
  const file = fileFor(urlPath);
  if (!file) { problems.push('no file for ' + loc); return block; }
  covered.add(path.normalize(file));
  const vids = videoObjects(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  const seen = new Set();
  let add = '';
  for (const v of vids) {
    const key = v.contentUrl || v.embedUrl;
    if (seen.has(key)) continue;
    seen.add(key);
    const e = entry(v, problems, urlPath);
    if (e) { add += e; count++; }
  }
  return add ? block.replace(/  <\/url>$/, add + '  </url>') : block;
});

// Every page with a video must be in the sitemap.
const pagesWithVideo = [];
(function scan(dir) {
  for (const f of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = path.join(dir, f.name);
    if (f.isDirectory()) { if (!/^(node_modules|\.git|admin|api|assets|lib|scripts|data)$/.test(f.name)) scan(rel); }
    else if (f.name.endsWith('.html') && /"VideoObject"/.test(fs.readFileSync(path.join(ROOT, rel), 'utf8'))) pagesWithVideo.push(path.normalize(rel));
  }
})('.');
for (const p of pagesWithVideo) if (!covered.has(p)) problems.push('page with video is not in the sitemap: ' + p);

console.log(`${count} video entries`);
problems.forEach((p) => console.log('note: ' + p));
if (!CHECK) fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), map);
