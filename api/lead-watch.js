// Vercel Cron (vercel.json "crons", once a day): the backstop for the spike alert in
// lib/form-guard.js, which only sees one server instance. Reads the last day of sent
// email from Resend and emails ALERT_TO (or INQUIRY_TO) if leads or bounces look like
// a bot got through.
//
// Needs a Resend key that can read the email log (a "sending only" key gets a 401,
// which is logged and nothing else happens). If CRON_SECRET is set in Vercel, only
// Vercel's cron can call this.

'use strict';

const { sendAlert, alertRecipients, overLimit } = require('../lib/form-guard.js');

const DAY = 24 * 60 * 60 * 1000;
const MAX_LEADS = 10;   // a busy real day is 3 or 4
const MAX_BOUNCES = 3;  // confirmations to made-up or stolen addresses bounce

async function lastDay() {
  const out = [];
  let after = '';
  for (let page = 0; page < 5; page++) {
    const r = await fetch('https://api.resend.com/emails?limit=100' + (after ? '&after=' + encodeURIComponent(after) : ''), {
      headers: { 'Authorization': 'Bearer ' + process.env.RESEND_API_KEY },
    });
    if (!r.ok) throw new Error('Resend ' + r.status);
    const j = await r.json();
    const batch = j.data || [];
    for (const m of batch) {
      if (Date.now() - Date.parse(String(m.created_at).replace(' ', 'T').replace(/\+00$/, 'Z')) > DAY) return out;
      out.push(m);
    }
    if (!j.has_more || !batch.length) break;
    after = batch[batch.length - 1].id;
  }
  return out;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (process.env.CRON_SECRET && req.headers.authorization !== 'Bearer ' + process.env.CRON_SECRET) {
    return res.status(401).json({ ok: false });
  }
  if (!process.env.CRON_SECRET && !/^vercel-cron\//.test(String(req.headers['user-agent'] || ''))) return res.status(401).json({ ok: false });
  if (overLimit('lead-watch', 2, 60 * 60 * 1000)) return res.status(429).json({ ok: false });
  if (!process.env.RESEND_API_KEY || !alertRecipients().length) return res.status(200).json({ ok: true, skipped: 'not configured' });

  let mail;
  try { mail = await lastDay(); }
  catch (e) { console.error('[lead-watch]', e.message); return res.status(200).json({ ok: false }); }

  const leads = mail.filter(m => /^New inquiry/.test(m.subject || '')).length;
  const bounces = mail.filter(m => /^Got your inquiry/.test(m.subject || '') && /bounced|suppressed|complained/.test(m.last_event || '')).length;
  const alarm = leads >= MAX_LEADS || bounces >= MAX_BOUNCES;
  console.log('[lead-watch]', JSON.stringify({ leads, bounces, alarm }));
  if (alarm) {
    await sendAlert('Site alert: ' + leads + ' inquiries in the last 24 hours',
      'In the last 24 hours: ' + leads + ' inquiries reached Julie and ' + bounces + ' confirmation emails bounced or were blocked.\n\n' +
      'A normal day is a handful of inquiries and no bounces. If they look fake (made-up names, no details), a bot is getting past the form guard. ' +
      'Check the Vercel logs for lines starting with [guard].');
  }
  return res.status(200).json({ ok: true });
};
