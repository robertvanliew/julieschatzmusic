// Julie's store: checkout and downloads. See lib/store.js for songs, prices and settings.
//   GET  /api/store/                     is the store open?
//   POST /api/store/ { items: [...] }    starts a payment, returns what Stripe's form needs
//   POST /api/store/ { free: email }     emails the free pack; news: true joins Julie's list
//   GET  /api/store/?order=cs_...        the paid order's download links
//   GET  /api/store/?free=...            the free pack's download link

'use strict';

const { SITE, ITEMS, ORDER_DAYS, licensed, licenses, forSale, tidy, isOpen, stripe, paidItems, refunded, freeToken, freeOk, email, downloads, readBody, send, moreOf, noteOf } = require('../lib/store.js');
const { buildFreeEmail } = require('../lib/store-email.js');
const { visitor, overLimit } = require('../lib/form-guard.js');

// Only this site and its own Vercel previews may start a payment.
function siteFor(origin) {
  if (!origin) return SITE;
  try {
    const u = new URL(origin);
    if (u.protocol === 'https:' && /^(www\.)?julieschatzmusic\.com$/.test(u.hostname)) return u.origin;
    if (u.protocol === 'https:' && [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].includes(u.hostname)) return u.origin;
  } catch (e) {}
  return '';
}

module.exports = async function handler(req, res) {
  const query = new URL(req.url, SITE).searchParams, order = query.get('order'), free = query.get('free');
  try {
    if (req.method === 'GET' && !order && !free) return send(res, 200, { open: isOpen() });
    if (!isOpen()) return send(res, 503, { error: 'The store is not open yet.' });
    const ip = visitor(req).ip;

    if (req.method === 'GET') {
      if (overLimit('store-order:' + ip, 40, 600000)) return send(res, 429, { error: 'Too many tries. Please wait a few minutes.' });
      if (free) {
        if (!freeOk(free)) return send(res, 410, { error: 'This link has expired. You can ask for the free pack again in the store.' });
        return send(res, 200, { items: await downloads(['free-sampler']), licenses: licenses(['free-sampler']) });
      }
      if (!/^cs_[A-Za-z0-9_]{10,200}$/.test(order)) return send(res, 400, { error: 'That order link is not complete. Please use the link in your email.' });
      let session;
      try { session = await stripe('GET', '/checkout/sessions/' + order + '?expand[]=payment_intent.latest_charge'); }
      catch (e) { if (e.status === 404) return send(res, 404, { error: 'We could not find that order.' }); throw e; }
      const ids = paidItems(session);
      if (!ids) return send(res, 409, { error: 'This order has not been paid yet.', pending: session.status === 'complete' });
      if (refunded(session)) return send(res, 410, { error: 'This order was refunded, so its downloads are closed.' });
      if (Date.now() / 1000 - session.created > ORDER_DAYS * 86400) return send(res, 410, { error: 'This download link has expired. Write to bookings@julieschatzmusic.com and Julie will send your music again.' });
      return send(res, 200, { items: await downloads(ids), more: Number(session.metadata.more) > 0, gift: ids.every(id => ITEMS[id].gift), licenses: licenses(ids) });
    }

    if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
    const site = siteFor(req.headers.origin);
    if (!site) return send(res, 403, { error: 'Forbidden' });
    if (overLimit('store-pay:' + ip, 12, 600000)) return send(res, 429, { error: 'Too many tries. Please wait a few minutes.' });
    let body;
    try { body = JSON.parse((await readBody(req, 4000)).toString('utf8')); } catch (e) { return send(res, 400, { error: 'Please choose something first.' }); }
    if (!body || typeof body !== 'object') return send(res, 400, { error: 'Please choose something first.' });

    if (body.free !== undefined) {
      const to = String(body.free).trim().toLowerCase();
      if (body.website) return send(res, 200, { sent: true }); // a bot filled the hidden field
      if (to.length > 200 || !/^[^\s@<>",;]+@[^\s@<>",;]+\.[a-z]{2,}$/.test(to)) return send(res, 400, { error: 'Please check your email address.' });
      if (overLimit('store-free:' + ip, 4, 3600000) || overLimit('store-free-to:' + to, 2, 3600000)) return send(res, 429, { error: 'We already sent it. Please check your inbox and spam folder.' });
      if (!(await downloads(['free-sampler']))[0].files.length) return send(res, 409, { error: 'The free pack is not ready just yet.' });
      await email(to, buildFreeEmail(freeToken()), 'free-' + to + '-' + Math.floor(Date.now() / 60000));
      // Julie's list is her Stripe customer list. Only people who ticked the box join it.
      if (body.news === true) await stripe('POST', '/customers', { email: to, metadata: { news: 'yes', from: 'free-sampler' } }).catch(e => console.error('store list:', e.message));
      return send(res, 200, { sent: true });
    }

    const asked = Array.isArray(body.items) ? body.items.slice(0, 40).map(String) : [];
    if (!asked.length || !asked.every(forSale)) return send(res, 400, { error: 'Please choose something first.' });
    const more = moreOf(body.more), note = noteOf(body.note);
    if (more === null) return send(res, 400, { error: 'Please check the amount.' });
    const ids = tidy(asked), gift = ids.every(id => ITEMS[id].gift), one = gift && ids.length === 1;
    if (ids.some(licensed) && body.agree !== true) return send(res, 400, { error: 'Please agree to the license first.' });

    // Never take money for a file that is not there.
    const ready = await downloads(ids);
    const gone = ready.filter(s => !s.files.length);
    if (gone.length) return send(res, 409, { error: gone.map(s => s.title).join(' and ') + ' cannot be bought just yet. You have not been charged.' });

    const session = await stripe('POST', '/checkout/sessions', {
      mode: 'payment',
      ui_mode: 'embedded_page',
      return_url: site + '/store/thank-you/?order={CHECKOUT_SESSION_ID}',
      line_items: ids.map(id => ({
        quantity: 1,
        price_data: {
          currency: 'usd', unit_amount: ITEMS[id].price + (one ? more : 0),
          product_data: { name: ITEMS[id].title, description: (ITEMS[id].gift ? 'Donation. The download is for promotional use only. ' : 'Digital download. ') + ITEMS[id].by, images: [SITE + ITEMS[id].cover] },
        },
      })).concat(more && !one ? [{ quantity: 1, price_data: { currency: 'usd', unit_amount: more, product_data: { name: gift ? 'Added to your donation' : 'Extra for the music', description: 'The amount you chose to add' } } }] : []),
      allow_promotion_codes: true, // Julie makes codes in Stripe, no code change needed
      customer_creation: 'always',
      custom_fields: [{
        key: 'news', type: 'dropdown', optional: true,
        label: { type: 'custom', custom: 'Hear from Julie about new music?' },
        dropdown: { options: [{ label: 'Yes, email me', value: 'yes' }, { label: 'No thanks', value: 'no' }] },
      }],
      metadata: { store: 'julie-schatz', items: ids.join(','), more: more || null, note: note || null, license: ids.some(licensed) ? 'agreed: ' + licenses(ids).map(l => l.name).join(', ') : null },
    });
    return send(res, 200, { clientSecret: session.client_secret, key: process.env.STRIPE_PUBLISHABLE_KEY });
  } catch (e) {
    console.error('store:', e.message);
    return send(res, 502, { error: 'Something went wrong on our side. Please try again in a minute.' });
  }
};
module.exports.config = { api: { bodyParser: false } };
