// Julie's own music store. Used by api/store.js (checkout, downloads) and
// api/store-webhook.js (the email after payment).
//
// Prices and files live here, on the server. The browser only sends song names,
// so nobody can change a price or ask for a file they did not buy.
//
// Env vars (Vercel -> Settings -> Environment Variables). The store stays closed
// until all of them are set:
//   STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY, STRIPE_WEBHOOK_SECRET   Julie's own Stripe account
//   STORE_R2_ENDPOINT, STORE_R2_KEY_ID, STORE_R2_SECRET                read-only key for her bucket only
//   STORE_R2_BUCKET                                                    optional, julie-schatz-store by default
//   RESEND_API_KEY, RESEND_FROM                                        already set for the inquiry emails

'use strict';

const crypto = require('crypto');

const SITE = 'https://julieschatzmusic.com';
const STRIPE = 'https://api.stripe.com/v1';
const STRIPE_VERSION = '2026-12-16.endive';
const ORDER_DAYS = 30;      // how long the page behind the emailed link works
const LINK_SECONDS = 3600;  // how long each file link works once shown

// price is in cents.
// song: files are <id>.wav and <id>.mp3. pack: the file is <id>.zip. bundle: gives the packs in `has`.
// gift: a remix, for promotional use only. The listener chooses a donation; price is the smallest one.
// hold: shown on the page with a link to its own page, but not sold here yet.
const DUO = 'Soul Shades, Julie Schatz, DJ DX', art = n => '/assets/beats/covers/' + n + '.webp', single = n => '/assets/releases/' + n + '-640.webp';
const ITEMS = {
  'get-up': { type: 'song', title: 'Get Up', by: DUO, price: 300, cover: single('get-up') },
  'wait-for-me': { type: 'song', title: 'Wait For Me', by: DUO, price: 300, cover: single('covers/wait-for-me') },
  'beyond-your-mind': { type: 'song', title: 'Beyond Your Mind', by: DUO, price: 300, cover: single('covers/beyond-your-mind') },
  'buzz-in-london': { type: 'song', title: 'Buzz in London', by: 'Soul Shades, DJ DX, Julie Schatz', price: 300, cover: single('covers/buzz-in-london') },
  'every-time': { type: 'song', title: 'Every Time', by: 'Julie Schatz', price: 300, cover: single('covers/every-time') },
  'every-time-you-call-my-name': { type: 'song', title: 'Every Time You Call My Name', by: 'Julie Schatz', price: 300, cover: single('covers/every-time-you-call-my-name') },
  'just-wanna-love-you': { type: 'song', title: 'Just Wanna Love You', by: 'Julie Schatz', price: 300, cover: single('covers/just-wanna-love-you') },
  'i-can-feel-it': { type: 'song', title: 'I Can Feel It (In the Air Tonight)', by: 'Julie Schatz', price: 300, cover: single('covers/i-can-feel-it') },
  'always-on-time': { type: 'song', title: 'Always on Time (Julie Schatz Remake)', by: 'Julie Schatz', price: 100, gift: true, cover: single('covers/always-on-time') },
  'folded': { type: 'song', title: 'Folded (Julie Schatz Remix)', by: 'Julie Schatz', price: 100, gift: true, cover: single('covers/folded') },
  'in-a-sentimental-mood': { type: 'song', title: 'In a Sentimental Mood (Julie Schatz Remix)', by: 'Julie Schatz', price: 100, gift: true, cover: single('covers/in-a-sentimental-mood') },
  'losing-control-naima': { type: 'song', title: 'Losing Control / Naima (Julie Schatz Remix)', by: 'Julie Schatz', price: 100, gift: true, cover: single('covers/losing-control-naima') },
  'snooze': { type: 'song', title: 'Snooze (Ascension Remix)', by: 'Julie Schatz', price: 100, gift: true, cover: single('covers/snooze') },

  // Beats: a buyer may release their own song with one; Julie can sell the same beat again.
  'conquer-beat': { type: 'beat', title: 'Conquer', by: 'Beat by Julie Schatz', price: 2999, cover: single('covers/conquer-beat') },
  'galaxy-beat': { type: 'beat', title: 'Galaxy', by: 'Beat by Julie Schatz', price: 2999, cover: single('covers/galaxy-beat') },
  'fighting-chance-beat': { type: 'beat', title: 'Fighting Chance', by: 'Beat by Julie Schatz', price: 2999, cover: single('covers/fighting-chance-beat') },
  'highest-heights-beat': { type: 'beat', title: 'Highest Heights', by: 'Beat by Julie Schatz', price: 2999, cover: single('covers/highest-heights-beat') },
  'trenches-beat': { type: 'beat', title: 'Trenches', by: 'Beat by Julie Schatz', price: 2999, cover: single('covers/trenches-beat') },

  'live-violin-layered-strings': { type: 'pack', title: 'Live Violin and Layered Strings', by: '33 audio files', price: 2999, cover: art('neyOH') },
  'live-yamaha-piano': { type: 'pack', title: 'Live Yamaha Piano', by: '33 audio files', price: 2999, cover: art('AJ7Hj') },
  'pop-rnb-vocal-hooks': { type: 'pack', title: 'Pop RnB Vocal Hooks', by: '47 audio files, stems included', price: 2999, cover: art('jiJx9') },
  'pad-synth-lead-melodies': { type: 'pack', title: 'Pad, Synth and Lead Melodies', by: '32 audio files', price: 1499, cover: art('5NEhJ') },
  'layered-melodies-resampling': { type: 'pack', title: 'Layered Melodies for Resampling', by: '10 audio files and 5 bonus MP3s', price: 1499, cover: art('3BX6J') },
  'keys-organ-samples': { type: 'pack', title: 'Keys and Organ Samples', by: '16 audio files', price: 1499, cover: art('jtRZ0') },
  'piano-keys-organ-midi': { type: 'pack', title: 'Piano, Keys and Organ MIDI', by: '10 MIDI files', price: 1499, cover: art('fy1Gq') },
  'bass-808-lines': { type: 'pack', title: 'Bass and 808 Lines', by: '15 audio files', price: 999, cover: art('t2AOF') },
  'bass-lines-midi': { type: 'pack', title: 'Bass Lines MIDI', by: '10 MIDI files', price: 999, cover: art('d5Amr') },

  'all-9-packs-bundle': { type: 'bundle', title: 'All nine sample packs', by: 'Every pack in the store', price: 4999, cover: art('PK6Cm'),
    has: ['live-violin-layered-strings', 'live-yamaha-piano', 'pop-rnb-vocal-hooks', 'pad-synth-lead-melodies', 'layered-melodies-resampling', 'keys-organ-samples', 'piano-keys-organ-midi', 'bass-808-lines', 'bass-lines-midi'] },
  // Both on hold until Julie confirms what is inside. Then delete the word hold.
  'live-violin-piano-samples': { type: 'bundle', hold: true, title: 'Live Violin and Piano', by: 'Violin and piano together', price: 2999, cover: art('xlnQR'), has: ['live-violin-layered-strings', 'live-yamaha-piano'] },
  'soulful-piano-keys-organ-loops': { type: 'bundle', hold: true, title: 'Soulful Piano, Keys and Organ', by: 'Audio and MIDI together', price: 2999, cover: art('4qXc0'), has: ['keys-organ-samples', 'piano-keys-organ-midi', 'bass-808-lines', 'bass-lines-midi'] },

  'free-sampler': { type: 'free', title: 'Free Sampler', by: '17 audio files from the packs', price: 0, cover: art('Cy82d') },
};
const FORMATS = { song: [['wav', 'WAV, full quality'], ['mp3', 'MP3']], beat: [['wav', 'WAV, full quality'], ['mp3', 'MP3']], pack: [['zip', 'ZIP']], free: [['zip', 'ZIP']] };
const MORE_MAX = 50000;     // the most a buyer can add on top of the listed price, in cents
const known = id => Object.prototype.hasOwnProperty.call(ITEMS, id);
const forSale = id => known(id) && ITEMS[id].price > 0 && !ITEMS[id].hold;

// Packs and beats each come with their own license (assets/downloads/), agreed to before paying.
const LICENSE_LINE = 'Royalty-free for independent releases. Major label releases require clearance.';
const PACK_LICENSE = { name: 'sample pack license', page: '/sample-pack-license/', file: '/assets/downloads/license.txt', line: LICENSE_LINE };
const BEAT_LICENSE = { name: 'beat license', page: '/beat-license/', file: '/assets/downloads/beat-license.txt', line: 'One song, no stream limit. Keep your recording income and split the songwriting 50/50 with Julie. Major label releases require clearance.' };
const licenseOf = id => ({ pack: PACK_LICENSE, bundle: PACK_LICENSE, free: PACK_LICENSE, beat: BEAT_LICENSE })[ITEMS[id].type];
const licensed = id => !!licenseOf(id);
const licenses = ids => [...new Set(ids.map(licenseOf).filter(Boolean))].map(l => ({ name: l.name, page: l.page, file: l.file }));

// A bundle already holds its packs, so nobody pays twice for the same one.
function tidy(ids) {
  const all = [...new Set(ids)];
  const inside = (a, b) => a !== b && ITEMS[b].has && (ITEMS[a].has || [a]).every(x => ITEMS[b].has.includes(x));
  return all.filter(a => !all.some(b => inside(a, b)));
}
// What a buyer downloads: bundles opened up into their packs, each once.
const contents = ids => [...new Set(ids.flatMap(id => ITEMS[id].has || [id]))];

function isOpen() {
  return ['STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY', 'STRIPE_WEBHOOK_SECRET', 'STORE_R2_ENDPOINT', 'STORE_R2_KEY_ID', 'STORE_R2_SECRET', 'RESEND_API_KEY', 'RESEND_FROM']
    .every(k => process.env[k]);
}

// ---- Stripe ----
function form(obj, prefix, out) {
  out = out || new URLSearchParams();
  Object.keys(obj).forEach(k => {
    const v = obj[k], key = prefix ? prefix + '[' + k + ']' : k;
    if (v === undefined || v === null) return;
    if (typeof v === 'object') form(v, key, out); else out.append(key, String(v));
  });
  return out;
}
async function stripe(method, path, body) {
  const r = await fetch(STRIPE + path, {
    method,
    headers: { Authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY, 'Stripe-Version': STRIPE_VERSION, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body ? form(body) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error('Stripe ' + r.status + ' ' + ((j.error && (j.error.code || j.error.type)) || '')); e.status = r.status; throw e; }
  return j;
}

// Stripe signs every webhook. Rejects forged calls and replays older than five minutes.
function verifyWebhook(raw, header, secret, now) {
  const parts = String(header || '').split(',').map(p => p.split('='));
  const t = (parts.find(p => p[0] === 't') || [])[1];
  if (!t || !secret || Math.abs((now || Date.now()) / 1000 - Number(t)) > 300) return false;
  const want = crypto.createHmac('sha256', secret).update(t + '.').update(raw).digest();
  return parts.filter(p => p[0] === 'v1').some(p => {
    const got = Buffer.from(p[1] || '', 'hex');
    return got.length === want.length && crypto.timingSafeEqual(got, want);
  });
}

// The items of a paid order, or null. Only orders placed in this store count.
// A promo code can bring the total to zero; Stripe then says no_payment_required.
function paidItems(session) {
  if (!session || !['paid', 'no_payment_required'].includes(session.payment_status) || session.status !== 'complete') return null;
  if (!session.metadata || session.metadata.store !== 'julie-schatz') return null;
  const ids = String(session.metadata.items || '').split(',').filter(known);
  return ids.length ? ids : null;
}
// What the buyer chose to add, in cents. null when it is not a sensible amount.
function moreOf(v) { return v === undefined ? 0 : Number.isInteger(v) && v >= 0 && v <= MORE_MAX ? v : null; }
const noteOf = v => typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, 240) : '';
function refunded(session) {
  const c = session.payment_intent && session.payment_intent.latest_charge;
  return !!(c && c.refunded);
}

// ---- The free pack: a signed link sent by email, so the address has to be real ----
const freeSign = exp => crypto.createHmac('sha256', 'free-sampler|' + process.env.STORE_R2_SECRET).update(String(exp)).digest('hex').slice(0, 40);
function freeToken(now) { const exp = Math.floor((now || Date.now()) / 1000) + ORDER_DAYS * 86400; return exp + '-' + freeSign(exp); }
function freeOk(token, now) {
  const m = /^(\d{10})-([0-9a-f]{40})$/.exec(String(token));
  return !!m && Number(m[1]) > (now || Date.now()) / 1000 && crypto.timingSafeEqual(Buffer.from(m[2]), Buffer.from(freeSign(m[1])));
}

// ---- Email ----
async function email(to, mail, key) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json', 'Idempotency-Key': key.slice(0, 250) },
    body: JSON.stringify({ from: process.env.RESEND_FROM, to: [to], reply_to: 'bookings@julieschatzmusic.com', subject: mail.subject, html: mail.html, text: mail.text }),
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw new Error('Resend ' + r.status);
}

// ---- Her private bucket: signed links (AWS signature v4, which Cloudflare R2 uses) ----
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();
function presign(o) {
  const stamp = (o.date || new Date()).toISOString().replace(/[-:]|\.\d{3}/g, ''), day = stamp.slice(0, 8);
  const u = new URL(o.url), scope = day + '/' + o.region + '/s3/aws4_request';
  const q = Object.assign({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': o.id + '/' + scope, 'X-Amz-Date': stamp,
    'X-Amz-Expires': String(o.expires), 'X-Amz-SignedHeaders': 'host',
  }, o.query || {});
  const qs = Object.keys(q).sort().map(k => enc(k) + '=' + enc(q[k])).join('&');
  const canon = ['GET', u.pathname, qs, 'host:' + u.host + '\n', 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const text = ['AWS4-HMAC-SHA256', stamp, scope, crypto.createHash('sha256').update(canon).digest('hex')].join('\n');
  const key = hmac(hmac(hmac(hmac('AWS4' + o.secret, day), o.region), 's3'), 'aws4_request');
  return u.origin + u.pathname + '?' + qs + '&X-Amz-Signature=' + hmac(key, text).toString('hex');
}
function fileLink(key, saveAs, expires) {
  return presign({
    url: process.env.STORE_R2_ENDPOINT.replace(/\/+$/, '') + '/' + (process.env.STORE_R2_BUCKET || 'julie-schatz-store') + '/' + key.split('/').map(enc).join('/'),
    id: process.env.STORE_R2_KEY_ID, secret: process.env.STORE_R2_SECRET, region: 'auto', expires: expires || LINK_SECONDS,
    query: saveAs ? { 'response-content-disposition': 'attachment; filename="' + saveAs + '"' } : null,
  });
}
// Asks for one byte, the way a buyer's download would.
async function inBucket(key) {
  const r = await fetch(fileLink(key, '', 60), { headers: { Range: 'bytes=0-0' }, signal: AbortSignal.timeout(6000) });
  if (r.body) await r.body.cancel().catch(() => {});
  if (r.ok) return true;
  if (r.status === 404) return false;
  throw new Error('storage ' + r.status);
}
// Songs uploaded under the name Julie saved them with, or with their folder, still count.
const SAVED_AS = {
  'every-time': 'Every Time_Julie Schatz',
  'every-time-you-call-my-name': 'Every Time You Call My Name_Julie Schatz',
  'just-wanna-love-you': 'Just wanna love you_Julie Schatz',
  'i-can-feel-it': 'I can feel it_Julie Schatz_118BPM_Dmin',
  'always-on-time': 'Always on time remake_Julie schatz_109BPM_Am',
  'folded': 'Folded Remix_Julie Schatz',
  'in-a-sentimental-mood': 'In a Sentimental Mood Remix_Julie Schatz.p3',
  'losing-control-naima': 'Losing control_Naima remix_Julie Schatz',
  'snooze': 'Snooze Ascension Remix_Julie Schatz',
  'conquer-beat': 'Conquer_DarkEpicConfident_ForSportsOrSimilar__Trap_87BPM_Cmin_Julie Schatz',
  'galaxy-beat': "Dark Cinematic HipHop, Trap_'Galaxy'_Amin_86BPM_Julie Schatz",
  'fighting-chance-beat': 'FightingChance_DarkEastCoastHipHop_88BPM_Ebmin_Julie Schatz',
  'highest-heights-beat': 'Highest Heights_EngergeticConfident_ForSportsOrSimilar_HipHop_82BPM_Cmin_Julie Schatz',
  'trenches-beat': 'Trap, RnB type beat_Trenches_Instrumental_118BPM_Abmin_Julie Schatz',
};
async function findKey(id, ext) {
  const key = id + '.' + ext;
  if (await inBucket(key)) return key;
  if (!SAVED_AS[id]) return '';
  const saved = SAVED_AS[id] + '.' + ext;
  const home = 'Songs and beats for website/', others = [saved, 'beats/' + saved, 'Julie new tracks to upload/' + key, home + saved, home + 'beats/' + saved, home + home + saved, home + home + 'beats/' + saved];
  const found = await Promise.all(others.map(inBucket));
  return others[found.indexOf(true)] || '';
}
// -> [{ id, title, by, cover, files: [{ label, url }] }], bundles opened up
async function downloads(ids) {
  return Promise.all(contents(ids).map(async id => {
    const s = ITEMS[id], formats = FORMATS[s.type];
    const found = await Promise.all(formats.map(f => findKey(id, f[0])));
    return {
      id, title: s.title, by: s.by, cover: s.cover,
      files: formats.filter((f, i) => found[i]).map(f => ({ label: f[1], url: fileLink(found[formats.indexOf(f)], s.title + ' - Julie Schatz.' + f[0]) })),
    };
  }));
}

function readBody(req, max) {
  return new Promise((resolve, reject) => {
    const parts = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > max) { reject(new Error('too large')); req.destroy(); } else parts.push(Buffer.from(c)); });
    req.on('end', () => resolve(Buffer.concat(parts)));
    req.on('error', reject);
  });
}
function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

module.exports = { SITE, ITEMS, ORDER_DAYS, LICENSE_LINE, PACK_LICENSE, BEAT_LICENSE, licenseOf, licensed, licenses, known, forSale, tidy, contents, isOpen, stripe, verifyWebhook, paidItems, refunded, moreOf, noteOf, freeToken, freeOk, email, presign, downloads, readBody, send };
