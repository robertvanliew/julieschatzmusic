// Draws each clip's sound as 56 bars for the scrub bars in assets/js/clip-player.js and highlight-theater.js.
// Run after adding or replacing a clip: node scripts/build-clip-waves.js (needs ffmpeg).
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), BARS = 56;
const pages = execFileSync('git', ['ls-files', '*.html'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
const files = new Set();
for (const p of pages) {
  const h = fs.readFileSync(path.join(ROOT, p), 'utf8');
  for (const m of h.matchAll(/class="video-card" data-mp4="(\/[^"]+\.mp4)"/g)) files.add(m[1]); // homepage highlights
  if (!h.includes('/assets/js/clip-player.js')) continue;
  for (const m of h.matchAll(/<video[^>]* controls[\s\S]*?<\/video>/g)) for (const s of m[0].matchAll(/src="(\/[^"]+\.mp4)"/g)) files.add(s[1]);
}
const facts = JSON.parse(fs.readFileSync(path.join(__dirname, 'clip-facts.json'), 'utf8')); // who, what, when, where: confirmed facts only
const out = {};
for (const f of [...files].sort()) {
  const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type:format=duration', '-of', 'json', path.join(ROOT, f)], { encoding: 'utf8' }));
  if (!info.streams.some((s) => s.codec_type === 'audio')) { out[f] = { d: Math.round(info.format.duration * 10) / 10, w: [] }; console.log('no sound: ' + f); continue; }
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(ROOT, f), '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { maxBuffer: 1 << 28 });
  const n = pcm.length >> 1, size = Math.floor(n / BARS), v = [];
  for (let b = 0; b < BARS; b++) { let sum = 0; for (let i = 0; i < size; i++) { const x = pcm.readInt16LE((b * size + i) * 2); sum += x * x; } v.push(Math.sqrt(sum / size)); }
  const max = Math.max(...v), min = Math.min(...v);
  out[f] = { d: Math.round(n / 800) / 10, w: v.map((x) => Math.round(18 + 82 * (max > min ? (x - min) / (max - min) : 0))) };
}
for (const f in out) { if (facts[f]) Object.assign(out[f], facts[f]); else console.log('no facts yet: ' + f); }
fs.writeFileSync(path.join(ROOT, 'assets/data/clip-waves.json'), JSON.stringify(out) + '\n');
console.log(Object.keys(out).length + ' clips drawn');
