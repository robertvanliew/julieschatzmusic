// Server side of the form guard. Used by api/inquiry.js, api/picks.js and api/mcp.js.
//
// Dec 23 2026: a bot posted 46 fake inquiries with strangers' real addresses so the
// site would mail them confirmations (email bombing). lib/spam-check.js judges what a
// submission says; this file judges who sent it:
//
//   humanCheck()   Cloudflare Turnstile. The browser half is assets/js/form-guard.js.
//                  Off until TURNSTILE_SECRET_KEY is set in Vercel. Fails open: if
//                  Cloudflare can't be reached, or the visitor's browser couldn't load
//                  the check, the lead still reaches Julie (it just gets no confirmation
//                  email), so a real couple is never locked out.
//   overLimit()    Per-visitor and per-address limits. Kept in memory, so they reset
//                  when Vercel starts a fresh instance: a brake on bursts, not a wall.
//   logBlocked()   One log line per blocked submission: country, browser, which check.
//                  No IP addresses are stored or logged.
//   noteDelivered() Emails ALERT_TO (or INQUIRY_TO) when leads arrive faster than real
//                  couples ever send them. api/lead-watch.js is the daily backstop.

'use strict';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

function visitor(req) {
  const h = (req && req.headers) || {};
  const ip = String(h['x-real-ip'] || h['x-forwarded-for'] || '').split(',')[0].trim();
  return {
    ip, // used for limits in memory only, never logged
    country: String(h['x-vercel-ip-country'] || '?').slice(0, 2),
    ua: String(h['user-agent'] || 'none').replace(/\s+/g, ' ').slice(0, 90),
  };
}

// -> { points, reason } to add to the spam score.
async function humanCheck(token, state, ip) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { points: 0, reason: '' };
  if (!token) {
    // The page's guard says the check couldn't load or wasn't finished: allow, but no confirmation.
    if (state === 'error' || state === 'pending') return { points: 2, reason: 'human check ' + state };
    return { points: 3, reason: 'no human check (page script never ran)' };
  }
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const body = new URLSearchParams({ secret, response: String(token).slice(0, 2048) });
    if (ip) body.set('remoteip', ip);
    const r = await fetch(VERIFY_URL, { method: 'POST', body, signal: ctrl.signal });
    clearTimeout(t);
    const j = await r.json();
    if (j.success) return { points: 0, reason: '' };
    return { points: 3, reason: 'human check failed (' + (j['error-codes'] || []).join(',') + ')' };
  } catch (e) {
    return { points: 1, reason: 'human check unreachable' };
  }
}

const hits = new Map();
// True once `key` has been seen more than `max` times inside `windowMs`. Counts this call.
function overLimit(key, max, windowMs) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter(t => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const k of hits.keys()) { hits.delete(k); if (hits.size < 4000) break; }
  return list.length > max;
}

function logBlocked(route, who, reasons, source) {
  console.warn('[guard] blocked', JSON.stringify({ route, source: source || '', country: who.country, ua: who.ua, reasons }));
}

// ─── spike alert ──────────────────────────────────────────────────────────
const delivered = [];
let lastAlert = 0;
const SPIKE_COUNT = 6, SPIKE_WINDOW = 60 * 60 * 1000, ALERT_GAP = 6 * 60 * 60 * 1000;

function alertRecipients() {
  return String(process.env.ALERT_TO || process.env.INQUIRY_TO || '')
    .split(/[,;\s]+/).map(s => s.replace(/^["'<]+|["'>.]+$/g, '').replace(/^mailto:/i, '').trim())
    .filter(s => /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(s));
}

async function sendAlert(subject, text) {
  const to = alertRecipients();
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM || !to.length) return false;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.RESEND_FROM, to, subject, text }),
  });
  if (!r.ok) console.error('[guard] alert failed', r.status);
  return r.ok;
}

async function noteDelivered(source) {
  const now = Date.now();
  delivered.push(now);
  while (delivered.length && now - delivered[0] > SPIKE_WINDOW) delivered.shift();
  if (delivered.length < SPIKE_COUNT || now - lastAlert < ALERT_GAP) return;
  lastAlert = now;
  try {
    await sendAlert('Site alert: ' + delivered.length + ' inquiries in the last hour',
      delivered.length + ' inquiries reached Julie in the last hour (latest from: ' + (source || 'website') + ').\n\n' +
      'Real couples almost never send this many. If they look fake (made-up names, no details), a bot is getting past the form guard. ' +
      'Check the inbox, then the Vercel logs for lines starting with [guard].\n\nThis alert repeats at most every 6 hours.');
  } catch (e) { console.error('[guard] alert', e.message); }
}

module.exports = { visitor, humanCheck, overLimit, logBlocked, noteDelivered, sendAlert, alertRecipients };
