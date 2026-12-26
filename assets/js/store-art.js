/* The buyer's print: the cover engraved in fine lines, the way a banknote is. The seed bends the
   lines, so no two are alike. Ivory is the listed price; gold rises with what the buyer adds.
   Used by store.js while choosing and by store-thank-you.js for the finished print. */
window.JSMArt = (function () {
  'use strict';
  var STEPS = [0, 1, 2, 3, 4, 5, 7, 10, 12, 15, 20, 25, 30, 40, 50, 75, 100], LINES = 118;
  function at(cents) { // where an extra amount sits from 0 to 16
    var d = cents / 100, i = 0;
    while (i < 16 && STEPS[i + 1] <= d) i++;
    return i === 16 ? 16 : i + (d - STEPS[i]) / (STEPS[i + 1] - STEPS[i]);
  }
  function level(step) { return step > 0 ? 0.1 + 0.9 * Math.min(1, step / 16) : 0; } // how much of the print is gold
  function dice(seed) { var a = parseInt(seed, 16) >>> 0; return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function seed() { var b = new Uint32Array(1); crypto.getRandomValues(b); return ('0000000' + b[0].toString(16)).slice(-8); }
  function sheet(px) { var c = document.createElement('canvas'); c.width = c.height = px; return c; }

  function tones(img) { // the cover's light and dark, stretched to the full range
    var S = 220, c = sheet(S), g = c.getContext('2d', { willReadFrequently: true });
    g.filter = 'blur(1.1px)'; g.drawImage(img, 0, 0, S, S);
    var d = g.getImageData(0, 0, S, S).data, v = new Float32Array(S * S);
    for (var i = 0; i < v.length; i++) v[i] = (d[i * 4] * 0.46 + d[i * 4 + 1] * 0.5 + d[i * 4 + 2] * 0.04) / 255; // warm colours read as light, blues as dark
    var s = Array.from(v).sort(function (a, b) { return a - b; }), lo = s[Math.floor(s.length * 0.04)], hi = s[Math.floor(s.length * 0.96)];
    for (i = 0; i < v.length; i++) v[i] = Math.pow(Math.max(0, Math.min(1, (v[i] - lo) / (hi - lo || 1))), 0.85);
    return function (x, y) { // 0 to 1 across the cover, smoothed between pixels
      x = Math.max(0, Math.min(S - 1.01, x * S)); y = Math.max(0, Math.min(S - 1.01, y * S));
      var a = x | 0, b = y | 0, f = x - a, h = y - b, k = b * S + a;
      return (v[k] * (1 - f) + v[k + 1] * f) * (1 - h) + (v[k + S] * (1 - f) + v[k + S + 1] * f) * h;
    };
  }
  function engrave(img, code, px) { // small sizes get fewer lines, so they stay clean // -> the same engraving twice, in ivory and in gold
    var r = dice(code), tone = tones(img), angle = (r() - 0.5) * 1.1, ca = Math.cos(angle), sa = Math.sin(angle);
    var w = [0, 1, 2].map(function (i) { return { a: (0.034 - i * 0.009) * (0.6 + r()), u: (2.2 + i * 3.4) * (0.7 + r() * 0.7), v: (1.4 + i * 1.6) * (r() - 0.5) * 2, p: r() * 6.28 }; });
    var many = Math.round(Math.max(40, Math.min(LINES, px / 2.5))), gap = 1.45 / many, path = new Path2D(), step = 1.45 / 420;
    for (var n = 0; n <= many; n++) {
      var v0 = -0.725 + n * gap, up = [], down = [];
      for (var u = -0.725; u <= 0.7251; u += step) {
        var bend = 0; w.forEach(function (q) { bend += q.a * Math.sin(u * q.u + v0 * q.v + q.p); });
        var v = v0 + bend, x = 0.5 + u * ca - v * sa, y = 0.5 + u * sa + v * ca;
        var half = gap * (0.07 + 0.4 * tone(x, y));
        up.push([(x + sa * half) * px, (y - ca * half) * px]); down.push([(x - sa * half) * px, (y + ca * half) * px]);
      }
      up.forEach(function (q, i) { if (i) path.lineTo(q[0], q[1]); else path.moveTo(q[0], q[1]); });
      down.reverse().forEach(function (q) { path.lineTo(q[0], q[1]); }); path.closePath();
    }
    function ink(fill) { var c = sheet(px), g = c.getContext('2d'); g.fillStyle = fill(g); g.fill(path); return c; }
    return {
      px: px, ivory: ink(function () { return '#f4efe6'; }),
      gold: ink(function (g) { var f = g.createLinearGradient(0, 0, px, px); [[0, '#c79f4a'], [0.22, '#f3e2ae'], [0.4, '#d4b872'], [0.6, '#b98d3a'], [0.78, '#f0dca0'], [1, '#c9a350']].forEach(function (s) { f.addColorStop(s[0], s[1]); }); return f; })
    };
  }
  // Draws the print. `much` is 0 to 1 of gold; `wave` is the song's 56 loudness bars, which shape the gold's edge.
  function paint(g, art, x, y, size, much, wave, t, beat) {
    g.fillStyle = '#160b28'; g.fillRect(x, y, size, size);
    if (much <= 0) { g.drawImage(art.ivory, x, y, size, size); return; }
    var top = y + size * (1 - much) , tall = size * 0.06 * Math.min(1, (1 - much) * 8), k = 120, soft = wave.map(function (v, i) { var a = 0, n = 0; for (var j = Math.max(0, i - 2); j <= Math.min(wave.length - 1, i + 2); j++) { a += wave[j]; n++; } return a / n; });
    function edge(i) { var p = i / k * (wave.length - 1), a = Math.floor(p), f = p - a; f = f * f * (3 - 2 * f); var e = soft.length ? (soft[a] * (1 - f) + soft[Math.min(a + 1, soft.length - 1)] * f) / 100 : 0.5; return top + tall * (0.6 - 1.2 * e) + tall * 0.35 * Math.sin(i * 0.18 + t * 1.3) * (0.4 + beat); }
    function trace(close) { g.beginPath(); for (var i = 0; i <= k; i++) g.lineTo(x + size * i / k, much >= 1 ? y : Math.max(y, edge(i))); if (close !== undefined) { g.lineTo(x + size, close); g.lineTo(x, close); g.closePath(); } }
    g.save(); trace(y); g.clip(); g.drawImage(art.ivory, x, y, size, size); g.restore();
    g.save(); trace(y + size); g.clip(); g.fillStyle = '#2a1712'; g.fillRect(x, y, size, size); g.drawImage(art.gold, x, y, size, size); g.restore();
    if (much < 1) { trace(); g.strokeStyle = '#f3e2ae'; g.lineWidth = Math.max(1.5, size / 220); g.stroke(); }
  }
  return { STEPS: STEPS, at: at, level: level, seed: seed, engrave: engrave, paint: paint };
})();
