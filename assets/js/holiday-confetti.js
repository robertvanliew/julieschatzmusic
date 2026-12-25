/* Holiday greeting: real 3D paper and foil confetti falls once per visitor around a
   slim "Happy holidays" line that stays clear of the hero. Some pieces come to rest on the card and along the
   bottom of the screen, and drop away when the visitor scrolls. Nothing blocks
   the page. Visitors who ask for less motion get the card without the confetti.

   Last day: January 10, 2027 (visitor's own clock). The same date is in
   global-inquire-cta.js, which stops loading this file after it.
   Add ?holiday to any address to see it again. */
(function () {
  'use strict';
  var END = new Date(2027, 0, 11), again = /[?&]holiday\b/.test(location.search);
  if (window.__jsmHoliday || new Date() >= END) return;
  window.__jsmHoliday = true;
  // Remembered on the device, so a new tab or a later visit does not bring it back.
  function seenBefore() {
    try { if (localStorage.getItem('jsm-holiday')) return true; } catch (e) {}
    try { return !!sessionStorage.getItem('jsm-holiday'); } catch (e) { return false; }
  }
  if (!again && seenBefore()) return;

  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // [front colour, back colour, foil 1 or paper 0]
  var PAPER = [
    [[226, 190, 104], [176, 138, 62], 1], [[240, 214, 150], [190, 156, 84], 1],
    [[142, 68, 214], [98, 40, 160], 0], [[180, 108, 242], [128, 66, 190], 1],
    [[240, 146, 214], [196, 98, 168], 0], [[250, 244, 232], [214, 204, 188], 0],
    [[206, 210, 222], [150, 154, 170], 1]
  ];
  var show = null, canvas = null, card, leaveTimer = 0;

  /* engine:start (source shared with djdxmusic.com) */
  /* Real paper confetti, no library. Every piece is a bent 3D sheet lit by a room of
     lamps: foil mirrors them and flashes, tissue lets light through. Pieces fall the
     way paper does (slow when flat, fast when edge-on), blur when close to the eye,
     stir when the pointer passes, and settle on the card and the bottom of the page.
     Returns null where the browser has no WebGL 2; the greeting then shows alone. */
  function createConfetti(canvas, opts) {
    var gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: false });
    if (!gl) return null;

    var VS = '#version 300 es\n' +
      'precision highp float;' +
      'layout(location=0) in vec2 g; layout(location=1) in vec4 iPos; layout(location=2) in vec4 iQ; layout(location=3) in vec4 iDim;' +
      'layout(location=4) in vec4 iFront; layout(location=5) in vec4 iBack; layout(location=6) in vec4 iMisc;' +
      'uniform vec2 uView; uniform float uF; uniform float uShadow;' +
      'out vec2 q; out vec3 vN; out vec3 vP; flat out vec4 fDim; flat out vec4 fFront; flat out vec4 fBack; flat out vec4 fMisc; flat out float fBlur;' +
      'vec3 turn(vec4 k, vec3 v){ return v + 2.0*cross(k.xyz, cross(k.xyz, v) + k.w*v); }' +
      'vec3 sheet(vec2 p){' +
      '  if (iMisc.z > 0.5) {' +                       // streamer: a strip wound into a loose coil
      '    float t = p.y/iDim.y, a = t*iDim.z + iMisc.y, r = iDim.w*(0.75 + 0.35*sin(t*5.0 + iMisc.x));' +
      '    return vec3(cos(a)*r, t*iDim.y*0.55 + p.x, sin(a)*r);' +
      '  }' +
      '  float k = iDim.z/iDim.y, th = k*p.y, s = abs(k) < 1e-4 ? p.y : sin(th)/k, d = abs(k) < 1e-4 ? 0.0 : (1.0 - cos(th))/k;' +
      '  float w = iDim.w*p.y/iDim.y, c = cos(w), n = sin(w);' +
      '  return vec3(p.x*c, s, d + p.x*n);' +
      '}' +
      'void main(){' +
      '  float s0 = uF/(uF - iPos.z);' +
      '  fBlur = iMisc.z > 0.5 ? 0.0 : max(0.0, abs(iPos.z) - 90.0)*(iPos.z > 0.0 ? 0.017 : 0.0022)/s0;' +
      '  if (uShadow > 0.5) fBlur = 3.0;' +
      '  float m = iMisc.z > 0.5 ? 0.0 : fBlur + 1.0;' +
      '  vec2 p = g*(iDim.xy + 2.0*m); q = p;' +
      '  float e = 0.25; vec3 c = sheet(p);' +
      '  vec3 n = normalize(cross(sheet(p + vec2(e,0)) - c, sheet(p + vec2(0,e)) - c));' +
      '  vN = turn(iQ, n); vec3 P = iPos.xyz + turn(iQ, c);' +
      '  if (uShadow > 0.5) P.y += 2.0;' +
      '  vP = P; fDim = iDim; fFront = iFront; fBack = iBack; fMisc = vec4(iMisc.xyz, iPos.w);' +
      '  vec2 h = uView*0.5, S = h + (P.xy - h)*uF/(uF - P.z);' +
      '  gl_Position = vec4(S.x/h.x - 1.0, 1.0 - S.y/h.y, 0.0, 1.0);' +
      '}';

    var FS = '#version 300 es\n' +
      'precision highp float;' +
      'in vec2 q; in vec3 vN; in vec3 vP; flat in vec4 fDim; flat in vec4 fFront; flat in vec4 fBack; flat in vec4 fMisc; flat in float fBlur;' +
      'uniform vec2 uView; uniform float uF; uniform float uShadow; out vec4 o;' +
      'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }' +
      'float lamp(vec3 r, vec3 d, float t){ return pow(max(dot(r, normalize(d)), 0.0), t); }' +
      // The room the foil sees: dark floor, warm ceiling, two big soft lights, a few bulbs.
      'vec3 room(vec3 r){' +
      '  vec3 c = mix(vec3(0.05,0.04,0.04), vec3(0.30,0.27,0.25), smoothstep(-0.5, 0.9, r.y));' +
      '  c += vec3(1.0,0.93,0.82)*2.1*smoothstep(0.80, 0.93, dot(r, normalize(vec3(-0.55,0.65,0.55))));' +
      '  c += vec3(0.80,0.88,1.0)*1.0*smoothstep(0.86, 0.97, dot(r, normalize(vec3(0.85,0.15,0.5))));' +
      '  c += vec3(1.0,0.86,0.66)*(6.0*lamp(r, vec3(0.25,0.8,0.55), 260.0) + 5.0*lamp(r, vec3(-0.1,0.25,0.95), 420.0) + 4.0*lamp(r, vec3(0.5,-0.25,0.8), 320.0));' +
      '  return c;' +
      '}' +
      'float side(float x, float h, float b){ return smoothstep(-b, b, x + h) - smoothstep(-b, b, x - h); }' +
      'void main(){' +
      '  vec2 h = fDim.xy*0.5; vec2 aa = max(vec2(fBlur), fwidth(q)*0.75);' +
      '  float a = fBack.w > 0.5 ? 1.0 - smoothstep(-max(aa.x,aa.y), max(aa.x,aa.y), length(q) - h.x) : side(q.x, h.x, aa.x)*side(q.y, h.y, aa.y);' +
      '  if (fMisc.z > 0.5) a = 1.0;' +
      '  a *= fMisc.w; if (a < 0.004) discard;' +
      '  if (uShadow > 0.5) { o = vec4(0.0, 0.0, 0.0, a*0.42); return; }' +
      '  vec3 V = normalize(vec3(uView*0.5, uF) - vP), N = normalize(vN);' +
      '  bool front = dot(N, V) > 0.0; if (!front) N = -N;' +
      '  vec3 c = pow(front ? fFront.rgb : fBack.rgb, vec3(2.2)); float foil = fFront.w;' +
      // Foil is never perfectly flat: faint creases break up the reflections.
      '  N = normalize(N + foil*(1.0 - 0.8*fMisc.z)*0.05*vec3(sin(q.y*0.42 + q.x*0.2 + fMisc.x), sin(q.x*0.5 - q.y*0.25 + fMisc.x*2.0), 0.0));' +
      '  N.y = -N.y; V.y = -V.y;' +                    // the page counts down, the room counts up
      '  vec3 L = normalize(vec3(-0.45,0.75,0.5));' +
      '  float key = max(dot(N, L), 0.0), through = max(dot(-N, L), 0.0), edge = pow(1.0 - max(dot(N, V), 0.0), 4.0);' +
      '  vec3 metal = c*(room(reflect(-V, N))*1.25 + 0.10) + edge*0.18;' +
      '  float grain = 0.95 + 0.10*hash(floor(q*2.5) + fMisc.x);' +
      '  vec3 paper = c*grain*(0.26 + 0.24*(N.y*0.5 + 0.5) + 0.85*key + 0.50*through) + 0.03*key;' +
      '  vec3 x = mix(paper, metal, foil);' +
      '  x = x*(1.0 + 0.35*x)/(1.0 + x*0.75);' +
      '  x = pow(clamp(x, 0.0, 1.0), vec3(1.0/2.2));' +
      '  o = vec4(x*a, a);' +
      '}';

    function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      if (opts.onError) opts.onError(gl.getProgramInfoLog(prog) || 'link failed');
      return null;
    }
    gl.useProgram(prog);
    var uView = gl.getUniformLocation(prog, 'uView'), uF = gl.getUniformLocation(prog, 'uF'), uShadow = gl.getUniformLocation(prog, 'uShadow');

    var STRIDE = 24, MAX = 1400, data = new Float32Array(MAX * STRIDE), inst = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    function mesh(nx, ny) {
      var v = [], ix = [], x, y;
      for (y = 0; y <= ny; y++) for (x = 0; x <= nx; x++) v.push(x / nx - 0.5, y / ny - 0.5);
      for (y = 0; y < ny; y++) for (x = 0; x < nx; x++) { var i = y * (nx + 1) + x; ix.push(i, i + 1, i + nx + 1, i + 1, i + nx + 2, i + nx + 1); }
      var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
      for (var a = 1; a <= 6; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribDivisor(a, 1); }
      return { vao: vao, n: ix.length };
    }
    var slip = mesh(3, 8), coil = mesh(1, 120);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    var W = 0, H = 0, D = 1, F = 1000, bits = [], raf = 0, last = 0, clock = 0, rainUntil = 0, box = null, dead = false;
    var hand = { x: -9999, y: 0, vx: 0, vy: 0, t: 0 };
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function norm(q) { var l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l; return q; }

    function size() {
      D = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.round(W * D); canvas.height = Math.round(H * D); gl.viewport(0, 0, canvas.width, canvas.height);
      F = Math.max(900, H * 1.1); measure();
    }
    function measure() { var el = opts.card && opts.card(); box = el ? el.getBoundingClientRect() : null; }

    function make(p, first) {
      var kind = Math.random(), c = opts.palette[Math.floor(Math.random() * opts.palette.length)];
      var streamer = kind < 0.045, round = !streamer && kind > 0.9, small = W < 640 ? 0.85 : 1;
      // Most pieces share the page's depth; a few drift right past the eye, many hang further back.
      var u = Math.random(), z = streamer ? rnd(-350, 40) : u < 0.05 ? rnd(200, 430) : u < 0.6 ? rnd(-140, 120) : rnd(-800, -140);
      var s = F / (F - z), reach = W / s / 2 + 60, top = H / 2 - H / 2 / s;
      p.front = c[0]; p.back = c[1]; p.foil = c[2]; p.round = round ? 1 : 0; p.streamer = streamer ? 1 : 0;
      p.w = (streamer ? rnd(5, 7) : round ? rnd(10, 13) : rnd(8, 13)) * small;
      p.h = streamer ? rnd(150, 260) * small : round ? p.w : p.w * rnd(1.5, 2.3);
      p.curl = streamer ? rnd(14, 26) : rnd(0.25, 1.15) * (Math.random() < 0.5 ? -1 : 1);
      p.twist = streamer ? rnd(7, 12) * small : rnd(-0.55, 0.55);
      p.x = W / 2 + rnd(-reach, reach); p.z = z;
      p.y = top - (first ? 30 + Math.pow(Math.random(), 0.8) * H * 1.5 / s : rnd(40, 160));
      p.vx = rnd(-60, 60); p.vy = rnd(120, 260); p.vz = 0;
      p.q = streamer ? norm([rnd(-0.2, 0.2), 0, rnd(-0.25, 0.25), 1]) : norm([rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)]);
      p.o = [rnd(-5, 5), rnd(-3, 3), rnd(-5, 5)];
      // Its own habit: some slips roll fast about their long side, others rock and slide.
      p.roll = Math.random() < 0.55 ? rnd(5, 13) * (Math.random() < 0.5 ? -1 : 1) : 0;
      p.flat = rnd(6.2, 9.5); p.thin = rnd(1.9, 2.8); p.seed = rnd(0, 50); p.phase = rnd(0, 6.28);
      p.lands = !streamer && z > -140 && z < 120 && Math.random() < 0.6; p.lip = rnd(2, 9);
      p.rest = 0; p.settle = null; p.onCard = false; p.alpha = 1;
      return p;
    }

    function lie(p, secs) {
      var t = rnd(1.05, 1.3) / 2, r = rnd(0, 3.14) / 2, sx = Math.sin(t), cx = Math.cos(t), sz = Math.sin(r), cz = Math.cos(r);
      p.settle = [sx * cz, -sx * sz, cx * sz, cx * cz];   // flat on the ledge, turned any way
      if (p.settle[0] * p.q[0] + p.settle[1] * p.q[1] + p.settle[2] * p.q[2] + p.settle[3] * p.q[3] < 0) p.settle = p.settle.map(function (v) { return -v; });
      p.rest = secs; p.vx = p.vy = p.vz = 0;
    }
    function wake(p) { p.rest = 0; p.settle = null; p.onCard = false; p.lands = false; p.vy = 30; p.vx = rnd(-40, 40); p.o = [rnd(-6, 6), rnd(-3, 3), rnd(-6, 6)]; }

    function step(p, dt) {
      var i, q = p.q;
      if (p.rest > 0) {
        p.rest -= dt;
        for (i = 0; i < 4; i++) q[i] += (p.settle[i] - q[i]) * Math.min(1, dt * 14);
        norm(q);
        if (p.rest <= 0 || (p.onCard && !box)) wake(p);
        return true;
      }
      // Air: slow swirls that differ from place to place, plus the pointer's wake.
      var ax = 26 * Math.sin(p.y / 260 + clock * 0.7) + 18 * Math.sin(p.x / 330 - clock * 0.9 + p.z / 200), ay = 14 * Math.sin(p.x / 240 + clock * 0.8);
      var s = F / (F - p.z), sx = W / 2 + (p.x - W / 2) * s, sy = H / 2 + (p.y - H / 2) * s, hx = sx - hand.x, hy = sy - hand.y, hd = hx * hx + hy * hy;
      if (hd < 32400) { var pull = Math.exp(-hd / 9000); ax += hand.vx * pull * 0.7; ay += hand.vy * pull * 0.7; }
      if (p.streamer) {
        p.vx += (ax - p.vx) * Math.min(1, dt * 2); p.vy += (210 + ay - p.vy) * Math.min(1, dt * 2.5);
        p.phase += dt * 3.2; p.x += p.vx * dt; p.y += p.vy * dt;
        q[0] += Math.sin(clock * 1.7 + p.seed) * dt * 0.12; q[2] += Math.cos(clock * 1.3 + p.seed) * dt * 0.12; norm(q);
        return sy < H + p.h;
      }
      // The way the sheet faces, and its long side.
      var x = q[0], y = q[1], z = q[2], w = q[3];
      var nx = 2 * (x * z + w * y), ny = 2 * (y * z - w * x), nz = 1 - 2 * (x * x + y * y);
      var lx = 2 * (x * y - w * z), ly = 1 - 2 * (x * x + z * z), lz = 2 * (y * z + w * x);
      var rx = p.vx - ax, ry = p.vy - ay, rz = p.vz, vn = rx * nx + ry * ny + rz * nz, dn = (p.flat - p.thin) * vn;
      p.vx -= (p.thin * rx + dn * nx) * dt; p.vy += (900 - p.thin * ry - dn * ny) * dt; p.vz -= (p.thin * rz + dn * nz) * dt;
      // Air catches the leading edge and rocks the sheet; its own roll keeps it turning.
      var o = p.o, k = vn * 0.0011, damp = 1 - Math.min(0.9, dt * 1.7), along = o[0] * lx + o[1] * ly + o[2] * lz, push = p.roll ? (p.roll - along) * dt * 2.2 : 0;
      o[0] = (o[0] + (ny * rz - nz * ry) * k * dt * 6) * damp + lx * push;
      o[1] = (o[1] + (nz * rx - nx * rz) * k * dt * 6) * damp + ly * push;
      o[2] = (o[2] + (nx * ry - ny * rx) * k * dt * 6) * damp + lz * push;
      if (!p.roll) { o[0] += Math.sin(clock * 3.1 + p.seed) * dt * 9; o[2] += Math.cos(clock * 2.6 + p.seed * 2) * dt * 9; }
      var e = dt / 2;
      q[0] += (o[0] * w + o[1] * z - o[2] * y) * e; q[1] += (o[1] * w + o[2] * x - o[0] * z) * e;
      q[2] += (o[2] * w + o[0] * y - o[1] * x) * e; q[3] -= (o[0] * x + o[1] * y + o[2] * z) * e; norm(q);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt * 0.5;
      var now = H / 2 + (p.y - H / 2) * s;
      if (p.lands) {
        if (box && sy <= box.top && now > box.top && sx > box.left + 8 && sx < box.right - 8) {
          p.y = H / 2 + (box.top - 1 - H / 2) / s; lie(p, 60); p.onCard = true;
        } else if (now >= H - p.lip) { p.y = H / 2 + (H - p.lip - H / 2) / s; lie(p, rnd(4, 9)); }
      }
      return now < H + 60 * s;
    }

    function put(list, m, shadow) {
      if (!list.length) return;
      for (var i = 0, n = 0; i < list.length; i++) {
        var p = list[i], f = p.front, b = p.back;
        data[n++] = p.x; data[n++] = p.y; data[n++] = p.z; data[n++] = p.alpha;
        data[n++] = p.q[0]; data[n++] = p.q[1]; data[n++] = p.q[2]; data[n++] = p.q[3];
        data[n++] = p.w; data[n++] = p.h; data[n++] = p.curl; data[n++] = p.twist;
        data[n++] = f[0] / 255; data[n++] = f[1] / 255; data[n++] = f[2] / 255; data[n++] = p.foil;
        data[n++] = b[0] / 255; data[n++] = b[1] / 255; data[n++] = b[2] / 255; data[n++] = p.round;
        data[n++] = p.seed; data[n++] = p.phase; data[n++] = p.streamer; data[n++] = 0;
      }
      gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n);
      for (var a = 0; a < 6; a++) gl.vertexAttribPointer(a + 1, 4, gl.FLOAT, false, STRIDE * 4, a * 16);
      gl.uniform1f(uShadow, shadow ? 1 : 0);
      gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, list.length);
    }
    function isCoil(p) { return p.streamer; }
    function isSlip(p) { return !p.streamer; }

    function frame(now) {
      if (dead) return;
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016), i; last = now; clock += dt;
      hand.vx *= Math.exp(-dt * 5); hand.vy *= Math.exp(-dt * 5);
      bits = bits.filter(function (p) {
        for (i = 0; i < 2; i++) if (!step(p, dt / 2)) { if (clock < rainUntil) { make(p, false); return true; } return false; }
        return true;
      });
      bits.sort(function (a, b) { return a.z - b.z; });
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uView, W, H); gl.uniform1f(uF, F);
      put(bits.filter(isCoil), coil, false);
      put(bits.filter(function (p) { return p.rest > 0; }), slip, true);
      put(bits.filter(isSlip), slip, false);
      if (bits.length) raf = requestAnimationFrame(frame);
      else { raf = 0; if (opts.onEnd) opts.onEnd(); }
    }
    function onMove(e) {
      var t = performance.now(), gap = Math.max(8, t - hand.t) / 1000;
      if (gap < 0.2) { hand.vx = Math.max(-900, Math.min(900, (e.clientX - hand.x) / gap)); hand.vy = Math.max(-900, Math.min(900, (e.clientY - hand.y) / gap)); }
      hand.x = e.clientX; hand.y = e.clientY; hand.t = t;
    }
    function onScroll() { bits.forEach(function (p) { if (p.rest > 0 && !p.onCard) wake(p); }); }
    function destroy() {
      if (dead) return;
      dead = true; cancelAnimationFrame(raf);
      window.removeEventListener('resize', size); window.removeEventListener('scroll', onScroll); window.removeEventListener('pointermove', onMove);
    }
    window.addEventListener('resize', size); window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('pointermove', onMove, { passive: true });
    canvas.addEventListener('webglcontextlost', function () { if (!dead) { destroy(); if (opts.onEnd) opts.onEnd(); } });
    size();

    return {
      /* One throw. With seconds, pieces that leave the page come round again until then. */
      drop: function (seconds) {
        if (dead) return;
        var n = Math.round(Math.min(640, Math.max(190, W * H / 2100)));
        if (bits.length + n > 1300) return;
        while (n--) bits.push(make({}, true));
        rainUntil = clock + (seconds || 0);
        if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
      },
      measure: measure,
      destroy: destroy
    };
  }
  /* engine:end */

  function drop() {
    if (calm) return;
    if (!show) {
      canvas = document.createElement('canvas'); canvas.className = 'hc-fall'; canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
      var mine = canvas;
      show = createConfetti(canvas, {
        palette: PAPER,
        card: function () { return card && card.classList.contains('is-in') ? card : null; },
        onEnd: function () { var s = show; show = null; mine.remove(); if (s) s.destroy(); }
      });
      if (!show) { canvas.remove(); return; }
    }
    show.drop(3);
  }

  function leave() {
    clearTimeout(leaveTimer);
    if (!card) return;
    var c = card; card = null; if (show) show.measure();
    c.classList.remove('is-in');
    setTimeout(function () { c.remove(); }, 500);
  }
  function stay(ms) { clearTimeout(leaveTimer); leaveTimer = setTimeout(leave, ms); }

  function start() {
    if (!again && seenBefore()) return; // another tab showed it while this one waited
    try { localStorage.setItem('jsm-holiday', '1'); } catch (e) {}
    try { sessionStorage.setItem('jsm-holiday', '1'); } catch (e) {}
    var css = document.createElement('style');
    css.textContent =
      '.hc-fall { position:fixed; inset:0; width:100%; height:100%; z-index:9995; pointer-events:none; }' +
      // One slim line, clear of the headline and the buttons: bottom left on computers, beside the menu button on phones.
      '.hc-card { position:fixed; z-index:9994; left:24px; bottom:24px; box-sizing:border-box; display:flex; align-items:center; max-width:calc(100% - 48px); min-height:52px; padding:0 4px 0 20px; background:#1d0f33; border:1px solid rgba(212,184,114,0.55); border-radius:4px; box-shadow:0 12px 32px rgba(0,0,0,0.45); color:#f4efe6; white-space:nowrap; opacity:0; transform:translateY(20px); transition:opacity 420ms ease, transform 620ms cubic-bezier(.2,.9,.25,1); }' +
      '.hc-card.is-in { opacity:1; transform:none; }' +
      '.hc-card p { margin:0; font:400 20px/1.2 "Playfair Display", Georgia, serif; color:#fff; }' +
      '.hc-card button { min-height:44px; border:0; background:none; font:500 16px/1 Inter, system-ui, sans-serif; color:#f4efe6; cursor:pointer; }' +
      '.hc-card .hc-more { margin-left:12px; padding:0 8px; text-decoration:underline; text-decoration-color:#d4b872; text-underline-offset:5px; }' +
      '.hc-card .hc-more:hover { color:#ee8fd6; }' +
      '.hc-card .hc-close { flex:none; width:44px; padding:0; }' +
      '.hc-card .hc-close svg { display:block; margin:auto; width:14px; height:14px; stroke:currentColor; stroke-width:1.75; }' +
      '.hc-card button:focus-visible { outline:2px solid #d4b872; outline-offset:-2px; }' +
      '@media (max-width:900px) { .hc-card { top:14px; bottom:auto; left:14px; max-width:calc(100% - 84px); min-height:44px; padding-left:14px; transform:translateY(-20px); } }' +
      '@media (max-width:600px) { .hc-card p { font-size:17px; } .hc-card .hc-from { display:none; } .hc-card .hc-more { margin-left:4px; font-size:15px; } }' +
      '@media (max-width:359px) { .hc-card .hc-more { display:none; } }' +
      '@media (prefers-reduced-motion:reduce) { .hc-card { transition:opacity 200ms ease; transform:none; } }' +
      '@media print { .hc-card, .hc-fall { display:none; } }';
    document.head.appendChild(css);

    card = document.createElement('aside'); card.className = 'hc-card'; card.setAttribute('aria-label', 'Holiday greeting');
    card.innerHTML = '<div role="status"></div>' + (calm ? '' : '<button type="button" class="hc-more">More confetti</button>') +
      '<button type="button" class="hc-close" aria-label="Close the holiday greeting"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14"/></svg></button>';
    document.body.appendChild(card);
    var me = card;
    requestAnimationFrame(function () {
      me.firstChild.innerHTML = '<p>Happy holidays<span class="hc-from"> from Julie Schatz</span></p>';
      requestAnimationFrame(function () { me.classList.add('is-in'); setTimeout(function () { if (show) show.measure(); }, 640); });
    });
    var more = card.querySelector('.hc-more');
    if (more) more.addEventListener('click', function () { drop(); stay(10000); });
    card.querySelector('.hc-close').addEventListener('click', leave);
    card.addEventListener('pointerenter', function () { stay(10000); }); // a resting mouse must not hold it open
    card.addEventListener('pointerleave', function () { if (card) stay(4000); });
    card.addEventListener('focusin', function () { clearTimeout(leaveTimer); });
    card.addEventListener('focusout', function () { if (card) stay(4000); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') leave(); });
    drop();
    stay(10000);
  }
  // After the page itself has finished, and only while someone is looking at it.
  function ready() {
    setTimeout(function () {
      if (document.visibilityState === 'visible') return start();
      document.addEventListener('visibilitychange', function seen() {
        if (document.visibilityState !== 'visible') return;
        document.removeEventListener('visibilitychange', seen); start();
      });
    }, 900);
  }
  if (document.readyState === 'complete') ready(); else window.addEventListener('load', ready);
})();
