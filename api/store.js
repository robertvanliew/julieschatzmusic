// Julie's store: checkout and downloads. See lib/store.js for songs, prices and settings.
//   GET  /api/store/                     is the store open?
//   POST /api/store/ { songs: [...] }    starts a payment, returns what Stripe's form needs
//   GET  /api/store/?order=cs_...        the paid order's download links

'use strict';

const { SITE, SONGS, ORDER_DAYS, has, isOpen, stripe, paidSongs, downloads, readBody, send } = require('../lib/store.js');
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
  const order = new URL(req.url, SITE).searchParams.get('order');
  try {
    if (req.method === 'GET' && !order) return send(res, 200, { open: isOpen() });
    if (!isOpen()) return send(res, 503, { error: 'The store is not open yet.' });
    const ip = visitor(req).ip;

    if (req.method === 'GET') {
      if (!/^cs_[A-Za-z0-9_]{10,200}$/.test(order)) return send(res, 400, { error: 'That order link is not complete. Please use the link in your email.' });
      if (overLimit('store-order:' + ip, 40, 600000)) return send(res, 429, { error: 'Too many tries. Please wait a few minutes.' });
      let session;
      try { session = await stripe('GET', '/checkout/sessions/' + order); }
      catch (e) { if (e.status === 404) return send(res, 404, { error: 'We could not find that order.' }); throw e; }
      const ids = paidSongs(session);
      if (!ids) return send(res, 409, { error: 'This order has not been paid yet.', pending: session.status === 'complete' });
      if (Date.now() / 1000 - session.created > ORDER_DAYS * 86400) return send(res, 410, { error: 'This download link has expired. Write to bookings@julieschatzmusic.com and Julie will send your music again.' });
      return send(res, 200, { songs: await downloads(ids) });
    }

    if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
    const site = siteFor(req.headers.origin);
    if (!site) return send(res, 403, { error: 'Forbidden' });
    if (overLimit('store-pay:' + ip, 12, 600000)) return send(res, 429, { error: 'Too many tries. Please wait a few minutes.' });
    let body;
    try { body = JSON.parse((await readBody(req, 4000)).toString('utf8')); } catch (e) { return send(res, 400, { error: 'Please choose a song.' }); }
    const ids = Array.isArray(body && body.songs) ? [...new Set(body.songs.map(String))] : [];
    if (!ids.length || !ids.every(has)) return send(res, 400, { error: 'Please choose a song.' });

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
          currency: 'usd', unit_amount: SONGS[id].price,
          product_data: { name: SONGS[id].title, description: 'Digital download. ' + SONGS[id].by, images: [SITE + SONGS[id].cover] },
        },
      })),
      custom_fields: [{
        key: 'news', type: 'dropdown', optional: true,
        label: { type: 'custom', custom: 'Hear from Julie about new music?' },
        dropdown: { options: [{ label: 'Yes, email me', value: 'yes' }, { label: 'No thanks', value: 'no' }] },
      }],
      metadata: { store: 'julie-schatz', songs: ids.join(',') },
    });
    return send(res, 200, { clientSecret: session.client_secret, key: process.env.STRIPE_PUBLISHABLE_KEY });
  } catch (e) {
    console.error('store:', e.message);
    return send(res, 502, { error: 'Something went wrong on our side and you have not been charged. Please try again.' });
  }
};
module.exports.config = { api: { bodyParser: false } };
