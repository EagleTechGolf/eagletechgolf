/**
 * Stripe webhook handler — processes checkout.session.completed events.
 * MUST be mounted BEFORE express.json() middleware (requires raw body).
 * Does NOT own: order CRUD, checkout session creation.
 */
const express = require('express');
const pool = require('../db');
const { trackEvent } = require('../db/tracking');

const router = express.Router();

// Stripe webhook handler - MUST be BEFORE express.json() middleware
// Requires raw body for signature verification
router.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const sig = req.headers['stripe-signature'];
    const rawBody = req.body.toString('utf8');
    let event;

    // Parse webhook (simplified - no signature verification in MVP)
    event = JSON.parse(rawBody);

    // Log webhook received
    console.log(`[Stripe Webhook] Event type: ${event.type}`);

    // Handle checkout.session.completed
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const sessionId = session.id;
      const customerEmail = session.customer_details?.email;
      const clientRefId = session.client_reference_id; // e.g. "order_12"
      const paymentIntentId = session.payment_intent;

      console.log(`[Stripe] Checkout session completed: ${sessionId} - ${customerEmail} - ref: ${clientRefId}`);

      let orderId = null;

      // Strategy 1: Match by client_reference_id (most reliable — set at checkout URL creation)
      if (clientRefId && clientRefId.startsWith('order_')) {
        const parsedId = parseInt(clientRefId.replace('order_', ''), 10);
        if (!isNaN(parsedId)) {
          const checkResult = await pool.query(
            `SELECT id FROM orders WHERE id = $1 AND status = 'pending'`,
            [parsedId]
          );
          if (checkResult.rows.length > 0) {
            orderId = parsedId;
            console.log(`[Stripe] Matched order #${orderId} via client_reference_id`);
          }
        }
      }

      // Strategy 2: Fallback — match by customer email + pending status
      if (!orderId && customerEmail) {
        const emailMatch = await pool.query(
          `SELECT id FROM orders WHERE customer_email = $1 AND status = 'pending' ORDER BY created_at DESC LIMIT 1`,
          [customerEmail]
        );
        if (emailMatch.rows.length > 0) {
          orderId = emailMatch.rows[0].id;
          console.log(`[Stripe] Matched order #${orderId} via customer email fallback`);
        }
      }

      if (orderId) {
        // Get order details before updating
        const orderDetails = await pool.query('SELECT * FROM orders WHERE id = $1', [orderId]);
        const orderData = orderDetails.rows[0];

        // Update order status to paid + capture payment intent ID
        await pool.query(
          `UPDATE orders
           SET status = 'paid', stripe_payment_intent_id = $1, stripe_session_id = $2, updated_at = NOW()
           WHERE id = $3`,
          [paymentIntentId || null, sessionId, orderId]
        );

        console.log(`✓ Order #${orderId} marked as paid via webhook - Customer: ${customerEmail}, PI: ${paymentIntentId}`);

        // Track order completion event
        trackEvent('order_complete', {
          sessionId: sessionId,
          userEmail: customerEmail,
          pagePath: '/webhooks/stripe',
          metadata: {
            order_id: orderId,
            total_cents: orderData.total_cents,
            items: orderData.items,
            confirmation_method: 'stripe_webhook'
          }
        }).catch(err => console.error('Order complete tracking failed:', err.message));
      } else {
        console.warn(`[Stripe] No pending order found for session: ${sessionId}, ref: ${clientRefId}, email: ${customerEmail}`);
      }
    }

    // Handle payment_intent.succeeded as backup confirmation
    if (event.type === 'payment_intent.succeeded') {
      const paymentIntent = event.data.object;
      const piEmail = paymentIntent.receipt_email || paymentIntent.charges?.data?.[0]?.billing_details?.email;
      console.log(`[Stripe] Payment intent succeeded: ${paymentIntent.id} - email: ${piEmail}`);

      // Match pending orders by customer email (payment_intent doesn't carry client_reference_id)
      if (piEmail) {
        const matchResult = await pool.query(
          `UPDATE orders
           SET status = 'paid', stripe_payment_intent_id = $1, updated_at = NOW()
           WHERE status = 'pending' AND customer_email = $2
           RETURNING id`,
          [paymentIntent.id, piEmail]
        );
        if (matchResult.rows.length > 0) {
          console.log(`✓ Order #${matchResult.rows[0].id} marked paid via payment_intent.succeeded`);
        }
      }
    }

    // Return 200 OK to acknowledge receipt (Stripe will retry if we don't)
    res.json({ received: true });
  } catch (err) {
    console.error('[Stripe Webhook] Error processing webhook:', err);
    // Still return 200 to prevent Stripe from retrying
    res.status(200).json({ error: 'Webhook processing error', received: true });
  }
});

module.exports = router;
