// Reads each store preview and writes assets/beats/pulse.json for the "Choose what you pay" step:
//   l, m, h  how loud the low, middle and high sound is, 20 times a second (one base-36 letter each)
//   n        the three strongest notes in every 2 seconds, as MIDI numbers. The harmony a buyer hears
//            when they give more is made of these, so it is always in the song's own key.
//   c        how far the song is tuned from A440, in cents
// Run after a preview changes: node scripts/build-store-pulse.js (needs ffmpeg).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'assets/beats/previews'), home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const SONGS = { 'get-up': '6836767202', 'wait-for-me': '1800388925', 'beyond-your-mind': '1793706674', 'buzz-in-london': '1784185762' };
// Keys confirmed by Julie's team, as the major key's home note (8 = Ab major, the same notes as F minor).
// The harmony then only ever uses that scale. Songs not listed use the notes found in the recording.
const KEYS = { 'get-up': 8 }, inKey = (id, pc) => !(id in KEYS) || [0, 2, 4, 5, 7, 9, 11].includes((pc - KEYS[id] + 12) % 12);
const RATE = 11025, N = 8192;

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len;
    for (let k = 0; k < len / 2; k++) {
      const c = Math.cos(a * k), s = Math.sin(a * k);
      for (let i = k; i < n; i += len) { const j = i + len / 2, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; }
    }
  }
}
function spectrum(x, at, n) {
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = (x[at + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
  fft(re, im); const m = new Float64Array(n / 2); for (let i = 0; i < n / 2; i++) m[i] = Math.hypot(re[i], im[i]); return m;
}
function read(file, id) {
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 's16le', '-'], { maxBuffer: 1 << 28 });
  const x = new Float32Array(pcm.length >> 1); for (let i = 0; i < x.length; i++) x[i] = pcm.readInt16LE(i * 2) / 32768;
  // Movement
  const step = RATE / 20, bands = [[30, 180], [180, 1800], [1800, 5000]].map(() => []), n = 1024;
  for (let f = 0; f * step < x.length; f++) { const m = spectrum(x, Math.round(f * step), n); [[30, 180], [180, 1800], [1800, 5000]].forEach((b, k) => { let s = 0; for (let i = Math.max(1, Math.round(b[0] * n / RATE)); i < b[1] * n / RATE; i++) s += m[i] * m[i]; bands[k].push(Math.sqrt(s)); }); }
  const word = v => { const s = v.slice().sort((a, b) => a - b), lo = s[Math.floor(s.length * 0.05)], hi = s[Math.floor(s.length * 0.97)] || 1; return v.map(q => Math.round(35 * Math.max(0, Math.min(1, (q - lo) / (hi - lo || 1)))).toString(36)).join(''); };
  // Notes: spectral peaks from 130 to 1100 Hz
  const peaks = [], secs = x.length / RATE, parts = Math.max(1, Math.round(secs / 2)); let sx = 0, sy = 0;
  for (let p = 0; p < parts; p++) {
    const list = [];
    for (let k = 0; k < 4; k++) {
      const m = spectrum(x, Math.round((p + k / 4) * 2 * RATE), N);
      for (let i = Math.floor(130 * N / RATE); i < 1100 * N / RATE; i++) if (m[i] > m[i - 1] && m[i] >= m[i + 1]) {
        const a = Math.log(m[i - 1] + 1e-9), b = Math.log(m[i] + 1e-9), c = Math.log(m[i + 1] + 1e-9), note = 69 + 12 * Math.log2((i + (a - c) / (2 * (a - 2 * b + c))) * RATE / N / 440), w = m[i];
        list.push([note, w]); sx += w * Math.cos(2 * Math.PI * note); sy += w * Math.sin(2 * Math.PI * note);
      }
    }
    peaks.push(list);
  }
  const tune = Math.atan2(sy, sx) / (2 * Math.PI), all = new Float64Array(12);
  const chroma = peaks.map(l => { const c = new Float64Array(12); l.forEach(q => { const t = q[0] - tune, r = Math.round(t); if (Math.abs(t - r) < 0.35) { c[((r % 12) + 12) % 12] += q[1]; } }); const s = c.reduce((a, b) => a + b, 0) || 1; return c.map(v => v / s); });
  chroma.forEach(c => c.forEach((v, i) => { all[i] += v / parts; }));
  let prev = [62, 67, 71];
  const notes = chroma.map(c => {
    const score = Array.from(c, (v, i) => [i, v * 0.8 + all[i] * 0.2]).filter(q => inKey(id, q[0])).sort((a, b) => b[1] - a[1]), pick = [];
    for (const q of score) { if (pick.length < 3 && pick.every(p => { const d = Math.abs(p - q[0]); return d !== 1 && d !== 11; })) pick.push(q[0]); } // never two notes a semitone apart
    // each voice moves to the nearest free note, between middle C and the G above the next one
    const free = pick.slice(); prev = prev.map(v => { let best = null; free.forEach(pc => { for (let m = 60; m < 80; m++) if (m % 12 === pc && (!best || Math.abs(m - v) < Math.abs(best - v))) best = m; }); free.splice(free.indexOf(best % 12), 1); return best; }); return prev;
  });
  return { l: word(bands[0]), m: word(bands[1]), h: word(bands[2]), n: notes, c: Math.round(tune * 100) };
}
(async () => {
  const out = {};
  for (const id in SONGS) {
    const at = home.indexOf('data-apple-id="' + SONGS[id] + '"'), url = /data-preview="([^"]+)"/.exec(home.slice(at))[1], f = path.join(os.tmpdir(), 'jsm-pulse-' + id + '.m4a');
    const r = await fetch(url); if (!r.ok) throw Error(id + ' preview ' + r.status);
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); out[id] = read(f, id); fs.unlinkSync(f);
  }
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.mp3')).sort()) out[f.slice(0, -4)] = read(path.join(DIR, f), f.slice(0, -4));
  fs.writeFileSync(path.join(ROOT, 'assets/beats/pulse.json'), JSON.stringify(out) + '\n');
  const NAME = 'C C# D Eb E F F# G Ab A Bb B'.split(' ');
  for (const id in out) console.log(id, out[id].l.length / 20 + 's', out[id].c + 'c', out[id].n.slice(0, 8).map(c => c.map(m => NAME[m % 12]).join('.')).join(' '));
})();
