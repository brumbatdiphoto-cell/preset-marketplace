const express = require('express');
const Stripe = require('stripe');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '');
const DOMAIN = process.env.DOMAIN || 'http://localhost:3000';

router.post('/checkout/:presetId', requireAuth, async (req, res) => {
  const preset = db.prepare('SELECT * FROM presets WHERE id = ?').get(req.params.presetId);
  if (!preset) return res.status(404).send('Preset not found.');

  if (preset.seller_id === req.session.userId) {
    return res.status(400).send("You can't buy your own preset.");
  }

  const already = db.prepare('SELECT id FROM purchases WHERE buyer_id = ? AND preset_id = ?')
    .get(req.session.userId, preset.id);
  if (already) return res.redirect('/presets/' + preset.id);

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: {
            name: preset.title,
            description: preset.description ? preset.description.slice(0, 200) : undefined
          },
          unit_amount: preset.price_cents
        },
        quantity: 1
      }],
      success_url: `${DOMAIN}/checkout/success?session_id={CHECKOUT_SESSION_ID}&preset_id=${preset.id}`,
      cancel_url: `${DOMAIN}/presets/${preset.id}`,
      metadata: { presetId: String(preset.id), buyerId: String(req.session.userId) }
    });

    res.redirect(303, session.url);
  } catch (err) {
    console.error(err);
    res.status(500).send('Could not start checkout: ' + err.message);
  }
});

router.get('/checkout/success', requireAuth, async (req, res) => {
  const { session_id, preset_id } = req.query;
  if (!session_id) return res.redirect('/');

  try {
    const session = await stripe.checkout.sessions.retrieve(session_id);

    if (session.payment_status !== 'paid') {
      return res.send('Payment not completed yet. If you were charged, please contact support.');
    }

    const existing = db.prepare('SELECT id FROM purchases WHERE stripe_session_id = ?').get(session_id);
    if (!existing) {
      db.prepare(`
        INSERT INTO purchases (buyer_id, preset_id, stripe_session_id, amount_cents)
        VALUES (?, ?, ?, ?)
      `).run(req.session.userId, preset_id, session_id, session.amount_total);
    }

    res.render('checkout-success', { title: 'Purchase complete', presetId: preset_id });
  } catch (err) {
    console.error(err);
    res.status(500).send('Could not confirm payment: ' + err.message);
  }
});

module.exports = router;
