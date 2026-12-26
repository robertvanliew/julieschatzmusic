// The "your music is ready" email. Same look as lib/picks-email.js.
'use strict';

const { SITE, ORDER_DAYS } = require('./store.js');
const SERIF = "Georgia, 'Times New Roman', serif", SANS = 'Arial, Helvetica, sans-serif';
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function buildStoreEmail(d) {
  const link = SITE + '/store/thank-you/?order=' + encodeURIComponent(d.order);
  const first = String(d.name).trim().split(/\s+/)[0], hi = 'Hi' + (first ? ' ' + first : '') + ',';
  const total = '$' + (d.total / 100).toFixed(2), many = d.items.length > 1, one = d.items[0].title + (d.items[0].has ? ' are' : ' is');
  const many0 = d.items.length > 1, terms = [['beat license', '/beat-license/', s => s.type === 'beat'], ['sample pack license', '/sample-pack-license/', s => ['pack', 'bundle', 'free'].includes(s.type)]].filter(t => d.items.some(t[2]));
  const gift = d.items.every(s => s.gift), solo = gift && !many0, more = solo ? 0 : d.more, cost = s => '$' + ((s.price + (solo ? d.more || 0 : 0)) / 100).toFixed(2), extra = gift ? 'Added to your donation' : 'The extra you added';
  const line = (gift ? 'Thank you for your donation. ' : 'Thank you for buying straight from me' + (d.more ? ', and for giving more than the price. ' : '. ')) + (many ? 'Everything is' : one) + ' ready to download.';
  const keep = 'The link works for ' + ORDER_DAYS + ' days, so save the ' + 'files' + ' to your computer or phone. If anything goes wrong, reply to this email.' + (d.items.some(s => s.gift) ? ' The remixes are for promotional use only, so please do not sell or upload them.' : '') + terms.map(t => ' Your ' + t[0] + ' is at ' + SITE + t[1]).join('');
  const rows = d.items.map(s => '<tr><td style="padding:12px 0;border-bottom:1px solid #eee8f3;font-family:' + SERIF + ';font-size:19px;color:#1a1428;">' + esc(s.title) + '</td>' +
    '<td align="right" style="padding:12px 0;border-bottom:1px solid #eee8f3;font-family:' + SANS + ';font-size:14px;color:#6f6a7a;">' + cost(s) + '</td></tr>').join('') + (more ? '<tr><td style="padding:12px 0;border-bottom:1px solid #eee8f3;font-family:' + SERIF + ';font-size:19px;color:#1a1428;">' + extra + '</td><td align="right" style="padding:12px 0;border-bottom:1px solid #eee8f3;font-family:' + SANS + ';font-size:14px;color:#6f6a7a;">$' + (more / 100).toFixed(2) + '</td></tr>' : '');
  const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Your downloads are ready</title></head><body style="margin:0;padding:0;background:#f3eff8;">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f3eff8;"><tr><td align="center" style="padding:28px 12px;">' +
    '<table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;">' +
    '<tr><td align="center" style="background:#0F0A1A;border-radius:10px 10px 0 0;padding:30px 24px;"><img src="' + SITE + '/assets/email/logo-ivory.png" width="150" alt="Julie Schatz Music" style="display:block;width:150px;height:auto;margin:0 auto;border:0;"></td></tr>' +
    '<tr><td style="background:#ffffff;border-radius:0 0 10px 10px;padding:34px 36px;">' +
    '<p style="margin:0 0 14px;font-family:' + SERIF + ';font-size:26px;line-height:1.25;color:#1a1428;">' + esc(hi) + '</p>' +
    '<p style="margin:0 0 24px;font-family:' + SERIF + ';font-size:17px;line-height:1.6;color:#3d3750;">' + esc(line) + '</p>' +
    '<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td style="border-radius:999px;background:#7B2CBF;"><a href="' + esc(link) + '" style="display:inline-block;padding:15px 28px;font-family:' + SANS + ';font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;">Open your downloads</a></td></tr></table>' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:28px;border-top:1px solid #eee8f3;">' + rows +
    '<tr><td style="padding:12px 0;font-family:' + SANS + ';font-size:14px;font-weight:bold;color:#1a1428;">Total paid</td><td align="right" style="padding:12px 0;font-family:' + SANS + ';font-size:14px;font-weight:bold;color:#1a1428;">' + total + '</td></tr></table>' +
    '<p style="margin:18px 0 0;font-family:' + SANS + ';font-size:14px;line-height:1.6;color:#6f6a7a;">' + esc(keep) + '</p>' +
    '<p style="margin:22px 0 0;font-family:' + SERIF + ';font-size:19px;color:#1a1428;">Julie</p>' +
    '</td></tr></table></td></tr></table></body></html>';
  const text = [hi, '', line, '', 'Download: ' + link, '', d.items.map(s => s.title + '  ' + cost(s)).join('\n') + (more ? '\n' + extra + '  $' + (more / 100).toFixed(2) : ''), 'Total paid: ' + total, '', keep, '', 'Julie'].join('\n');
  return { subject: many ? 'Your downloads from Julie Schatz' : one + ' ready to download', html, text };
}
// The free pack. No price table.
function buildFreeEmail(token) {
  const m = buildStoreEmail({ name: '', order: '', total: 0, items: [{ title: 'Free Sampler', price: 0, type: 'free' }] });
  const link = SITE + '/store/thank-you/?free=' + token, old = SITE + '/store/thank-you/?order=';
  const line = 'Here is your free sampler: 17 live piano, violin, vocal, synth and bass samples from my packs.';
  const html = m.html.split('"' + old + '"').join('"' + link + '"').split(esc('Thank you for buying straight from me. Free Sampler is ready to download.')).join(esc(line)).replace(/<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:28px[\s\S]*?<\/table>/, '');
  return { subject: 'Your free sampler from Julie Schatz', html, text: ['Hi,', '', line, '', 'Download: ' + link, '', 'The link works for ' + ORDER_DAYS + ' days.', '', 'The license is at ' + SITE + '/sample-pack-license/', '', 'Julie'].join('\n') };
}
// To Julie, when a buyer wrote her a note at checkout.
function buildNoteEmail(d) {
  const who = d.name || d.from, bought = d.items.join(', ') + ', $' + (d.total / 100).toFixed(2);
  const p = (t, css) => '<p style="margin:0 0 18px;white-space:pre-wrap;' + css + '">' + esc(t) + '</p>';
  return {
    subject: 'A note from someone who ' + (d.gift ? 'downloaded' : 'bought') + ' your music',
    html: '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="margin:0;padding:32px;background:#ffffff;color:#1a1428;">' + p(d.note, 'font:22px/1.5 ' + SERIF) + p(who + '\n' + d.from + '\nBought: ' + bought, 'font:15px/1.6 ' + SANS) + '</body></html>',
    text: d.note + '\n\n' + who + '\n' + d.from + '\nBought: ' + bought,
  };
}
module.exports = { buildStoreEmail, buildFreeEmail, buildNoteEmail };
