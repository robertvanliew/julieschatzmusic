// Draws the store's previews as 56 bars, the same way scripts/build-clip-waves.js draws the videos.
// Run after a preview changes, then run build-store-page.js: node scripts/build-store-waves.js (needs ffmpeg).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), BARS = 56, home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const SONGS = { 'get-up': '6836767202', 'wait-for-me': '1800388925', 'beyond-your-mind': '1793706674', 'buzz-in-london': '1784185762' };
const DIR = path.join(ROOT, 'assets/beats/previews');
function draw(file) {
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { maxBuffer: 1 << 28 });
  const n = pcm.length >> 1, size = Math.floor(n / BARS), v = [];
  for (let b = 0; b < BARS; b++) { let sum = 0; for (let i = 0; i < size; i++) { const x = pcm.readInt16LE((b * size + i) * 2); sum += x * x; } v.push(Math.sqrt(sum / size)); }
  const max = Math.max(...v), min = Math.min(...v);
  return { d: Math.round(n / 800) / 10, w: v.map(x => Math.round(18 + 82 * (max > min ? (x - min) / (max - min) : 0))) };
}
(async () => {
  const out = {};
  for (const id in SONGS) {
    const at = home.indexOf('data-apple-id="' + SONGS[id] + '"'), url = /data-preview="([^"]+)"/.exec(home.slice(at))[1];
    const f = path.join(os.tmpdir(), 'jsm-preview-' + id + '.m4a');
    const r = await fetch(url); if (!r.ok) throw Error(id + ' preview ' + r.status);
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); out[id] = draw(f); fs.unlinkSync(f);
  }
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.mp3')).sort()) out[f.slice(0, -4)] = draw(path.join(DIR, f));
  fs.writeFileSync(path.join(__dirname, 'store-waves.json'), JSON.stringify(out) + '\n');
  fs.writeFileSync(path.join(ROOT, 'assets/beats/bars.json'), JSON.stringify(Object.fromEntries(Object.keys(out).map(k => [k, out[k].w]))) + '\n'); // for the thank-you print
  console.log(Object.keys(out).map(k => k + ' ' + out[k].d + 's').join('\n'));
})();
