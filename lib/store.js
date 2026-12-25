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
const LINK_SECONDS = 900;   // how long each file link works once shown

// price is in cents. files: the names in the bucket; a format that is not there is left out.
const SONGS = {
  'get-up': { title: 'Get Up', by: 'Soul Shades, Julie Schatz, DJ DX', price: 300, cover: '/assets/releases/get-up-640.webp' },
  'wait-for-me': { title: 'Wait For Me', by: 'Soul Shades, Julie Schatz, DJ DX', price: 300, cover: '/assets/releases/covers/wait-for-me-640.webp' },
  'beyond-your-mind': { title: 'Beyond Your Mind', by: 'Soul Shades, Julie Schatz, DJ DX', price: 300, cover: '/assets/releases/covers/beyond-your-mind-640.webp' },
  'buzz-in-london': { title: 'Buzz in London', by: 'Soul Shades, DJ DX, Julie Schatz', price: 300, cover: '/assets/releases/covers/buzz-in-london-640.webp' },
};
const FORMATS = [['wav', 'WAV, full quality'], ['mp3', 'MP3']];
const has = id => Object.prototype.hasOwnProperty.call(SONGS, id);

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

// The songs of a paid order, or null. Only orders placed in this store count.
function paidSongs(session) {
  if (!session || session.payment_status !== 'paid' || !session.metadata || session.metadata.store !== 'julie-schatz') return null;
  const ids = String(session.metadata.songs || '').split(',').filter(has);
  return ids.length ? ids : null;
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
    url: process.env.STORE_R2_ENDPOINT.replace(/\/+$/, '') + '/' + (process.env.STORE_R2_BUCKET || 'julie-schatz-store') + '/' + enc(key),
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
// -> [{ id, title, by, cover, files: [{ label, url }] }]
async function downloads(ids) {
  return Promise.all(ids.map(async id => {
    const s = SONGS[id];
    const found = await Promise.all(FORMATS.map(f => inBucket(id + '.' + f[0])));
    return {
      id, title: s.title, by: s.by, cover: s.cover,
      files: FORMATS.filter((f, i) => found[i]).map(f => ({ label: f[1], url: fileLink(id + '.' + f[0], s.title + ' - Julie Schatz.' + f[0]) })),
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

module.exports = { SITE, SONGS, ORDER_DAYS, has, isOpen, stripe, verifyWebhook, paidSongs, presign, downloads, readBody, send };
