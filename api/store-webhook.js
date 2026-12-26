// Stripe calls this after a payment. It emails the buyer the link to their music.
// Address to give Stripe, slash at the end included: https://julieschatzmusic.com/api/store-webhook/

'use strict';

const { ITEMS, isOpen, stripe, verifyWebhook, paidItems, email, readBody, send } = require('../lib/store.js');
const { buildStoreEmail, buildNoteEmail } = require('../lib/store-email.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  if (!isOpen()) return send(res, 503, { error: 'Not set up' });
  let raw;
  try { raw = await readBody(req, 500000); } catch (e) { return send(res, 413, { error: 'Too large' }); }
  if (!verifyWebhook(raw, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET)) return send(res, 400, { error: 'Bad signature' });
  try {
    const event = JSON.parse(raw.toString('utf8'));
    if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') return send(res, 200, { ignored: event.type });
    const s = event.data.object, ids = paidItems(s), who = s.customer_details || {};
    if (!ids || !who.email) return send(res, 200, { ignored: 'not a paid store order' });
    const mail = buildStoreEmail({ name: who.name || '', order: s.id, total: s.amount_total, more: Number(s.metadata.more) || 0, items: ids.map(id => ITEMS[id]) });
    // Stripe may call twice for one payment. The key makes sure one email goes out.
    await email(who.email, mail, 'store-' + s.id);
    if (s.metadata.note) await email('bookings@julieschatzmusic.com', buildNoteEmail({ name: who.name || '', from: who.email, note: s.metadata.note, total: s.amount_total, gift: ids.every(id => ITEMS[id].gift), items: ids.map(id => ITEMS[id].title) }), 'note-' + s.id);
    const news = (s.custom_fields || []).find(f => f.key === 'news');
    if (s.customer && news && news.dropdown && news.dropdown.value === 'yes') {
      await stripe('POST', '/customers/' + s.customer, { metadata: { news: 'yes', from: 'store' } }).catch(e => console.error('store list:', e.message));
    }
    return send(res, 200, { sent: true });
  } catch (e) {
    console.error('store webhook:', e.message);
    return send(res, 500, { error: 'Will retry' }); // Stripe tries again for up to three days
  }
};
module.exports.config = { api: { bodyParser: false } };
