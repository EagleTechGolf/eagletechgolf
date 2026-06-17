/**
 * Checkout & Payment routes — owns the Stripe payment flow end-to-end.
 * Creates checkout sessions, verifies payments via Polsia API, handles
 * customer self-confirmation, and runs background payment verification.
 * Does NOT own: order CRUD, product data, discount validation logic.
 */
const express = require('express');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const fetch = require('node-fetch');
const pool = require('../db');
const router = express.Router();

// Shared event tracker — imported by routes that need analytics
const { trackEvent } = require('../db/tracking');

// Payment links created through Polsia MCP (2026-05-09, batch 3).
// Each link has success_url=https://eagletechgolf.org/checkout/success?session_id={CHECKOUT_SESSION_ID}
// so Stripe substitutes the real session ID on redirect. Polsia tracks these sessions
// and /api/company-payments/verify can resolve them.
// Previous batches (batch 1: untracked, batch 2: May 9 without success_url) could never verify.
const STRIPE_LINKS = [
  { amount: 28,  url: 'https://buy.stripe.com/14A6oHgdUfo94MM3WxfUQ0w' },
  { amount: 30,  url: 'https://buy.stripe.com/5kQ6oH6Dkfo94MM3WxfUQ0x' },
  { amount: 35,  url: 'https://buy.stripe.com/9B6bJ17Ho8ZLdji8cNfUQ0y' },
  { amount: 50,  url: 'https://buy.stripe.com/7sYdR94vc3FrbbaboZfUQ0z' },
  { amount: 60,  url: 'https://buy.stripe.com/bJeeVdf9Q1xj5QQ1OpfUQ0A' },
  { amount: 70,  url: 'https://buy.stripe.com/aFa5kDaTA0tfdjieBbfUQ0B' },
  { amount: 80,  url: 'https://buy.stripe.com/dRm5kD1j0ek56UU50BfUQ0C' },
  { amount: 85,  url: 'https://buy.stripe.com/7sY8wP8Ls2Bn1AAct3fUQ0D' },
  { amount: 90,  url: 'https://buy.stripe.com/7sY7sLgdUfo9dji64FfUQ0E' },
  { amount: 100, url: 'https://buy.stripe.com/eVq3cv5zgek5djieBbfUQ0F' },
  { amount: 130, url: 'https://buy.stripe.com/9B67sL9Pw5Nzfrq64FfUQ0G' },
  { amount: 150, url: 'https://buy.stripe.com/cNi9ATd1I3Fr1AAakVfUQ0H' },
  { amount: 200, url: 'https://buy.stripe.com/8x24gz6Dkdg1enmdx7fUQ0I' },
  { amount: 250, url: 'https://buy.stripe.com/8x26oHaTAek5frqdx7fUQ0J' },
  { amount: 400, url: 'https://buy.stripe.com/cNieVde5Mdg1cfe50BfUQ0K' },
  { amount: 800, url: 'https://buy.stripe.com/3cI6oHd1I1xj4MMgJjfUQ0L' }
];

// ── Helpers ──────────────────────────────────────────────────────────

/** Look up a Stripe session directly via Polsia API to get client_reference_id.
 *  Used when /verify returns no ref — the session exists on Stripe but isn't
 *  tracked in Polsia's DB yet. */
async function lookupSessionDirectly(sessionId, context) {
  const { apiUrl, apiKey } = getPolsiaConfig();
  if (!apiKey || !sessionId || !sessionId.startsWith('cs_')) return null;

  try {
    const res = await fetch(`${apiUrl}/api/company-payments/session?session_id=${encodeURIComponent(sessionId)}`, {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });

    if (!res.ok) return null;

    const data = await res.json();
    const ref = data.client_reference_id || data.session?.client_reference_id
      || data.data?.client_reference_id || null;
    const email = data.customer_email || data.session?.customer_email
      || data.data?.customer_email || null;

    if (ref || email) {
      console.log(`[DIRECT-LOOKUP:${context}] sid=${sessionId.substring(0, 20)}... ref=${ref} email=${email}`);
    }
    return ref ? { clientReferenceId: ref, customerEmail: email } : null;
  } catch (err) {
    return null;
  }
}

/** Send order confirmation email to customer after payment is captured. */
async function sendOrderConfirmationEmail(order, paymentIntentId) {
  const { apiKey } = getPolsiaConfig();
  if (!apiKey || !order.customer_email) return;

  try {
    const itemsArray = Array.isArray(order.items) ? order.items : JSON.parse(order.items || '[]');
    const totalUSD = (order.total_cents / 100).toFixed(2);
    const orderNum = order.id;

    const itemRows = itemsArray.map(item => {
      const price = item.price_cents ? (item.price_cents / 100).toFixed(2) : (item.price * (item.quantity || 1)).toFixed(2);
      return `<tr>
        <td style="padding: 10px 0; border-bottom: 1px solid #e5e7eb; color: #374151; font-size: 15px;">
          ${item.name || item.product_name || 'Golf Item'}${item.quantity > 1 ? ` × ${item.quantity}` : ''}
        </td>
        <td style="padding: 10px 0; border-bottom: 1px solid #e5e7eb; color: #374151; font-size: 15px; text-align: right; white-space: nowrap;">
          $${price}
        </td>
      </tr>`;
    }).join('');

    const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background-color: #f5f5f5;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">
    <tr>
      <td style="padding: 40px 30px; text-align: center; background: linear-gradient(135deg, #1f2937 0%, #111827 100%);">
        <h1 style="margin: 0 0 8px; font-size: 26px; font-weight: 700; color: #ffffff;">EagleTech Golf ⛳</h1>
        <p style="margin: 0; font-size: 14px; color: #9ca3af;">Payment Confirmed</p>
      </td>
    </tr>
    <tr>
      <td style="padding: 40px 30px;">
        <h2 style="margin: 0 0 8px; font-size: 22px; color: #111827;">Order #${orderNum} — Confirmed!</h2>
        <p style="margin: 0 0 24px; font-size: 15px; color: #6b7280;">Your payment has been received and your order is being processed.</p>
        <div style="margin: 0 0 24px; padding: 20px; background-color: #f9fafb; border-radius: 8px; border: 1px solid #e5e7eb;">
          <table width="100%" cellpadding="0" cellspacing="0">${itemRows}
            <tr>
              <td style="padding: 14px 0 0; font-size: 16px; font-weight: 700; color: #111827;">Total</td>
              <td style="padding: 14px 0 0; font-size: 16px; font-weight: 700; color: #111827; text-align: right;">$${totalUSD}</td>
            </tr>
          </table>
        </div>
        <div style="margin: 0 0 24px; padding: 16px; background-color: #f0fdf4; border-left: 4px solid #16a34a; border-radius: 4px;">
          <p style="margin: 0; font-size: 14px; color: #166534;">
            ✓ Payment ID: ${paymentIntentId || 'Confirmed'}<br>
            ✓ A confirmation email has been sent to <strong>${order.customer_email}</strong>
          </p>
        </div>
        <div style="text-align: center; margin: 24px 0;">
          <a href="https://eagletechgolf.org/catalog" style="display: inline-block; padding: 14px 32px; background: linear-gradient(135deg, #1f2937 0%, #111827 100%); color: #ffffff; text-decoration: none; font-weight: 600; border-radius: 8px; font-size: 15px;">
            Continue Shopping →
          </a>
        </div>
        <p style="margin: 0; font-size: 13px; color: #9ca3af; text-align: center;">
          Questions? Reply to this email or visit <a href="https://eagletechgolf.org" style="color: #6b7280;">eagletech-golf.polsia.app</a>
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding: 20px 30px; text-align: center; background-color: #f5f5f5; border-top: 1px solid #e0e0e0;">
        <p style="margin: 0; font-size: 12px; color: #9ca3af;">© 2026 EagleTech Golf. Premium golf apparel & gear.</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const textBody = `Order #${orderNum} Confirmed!\n\nYour payment of $${totalUSD} has been received.\n\nOrder Details:\n${itemsArray.map(item => `  - ${item.name || item.product_name} × ${item.quantity || 1}: $${((item.price_cents ? item.price_cents / 100 : item.price) * (item.quantity || 1)).toFixed(2)}`).join('\n')}\n\nTotal: $${totalUSD}\n\nQuestions? Reply to this email or visit https://eagletechgolf.org\n\n© 2026 EagleTech Golf`;

    await fetch('https://polsia.com/api/proxy/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({
        to: order.customer_email,
        subject: `Order #${orderNum} Confirmed — EagleTech Golf`,
        body: textBody,
        html: html,
        transactional: true
      })
    });

    console.log(`[EMAIL] Order confirmation sent for #${orderNum} to ${order.customer_email}`);
  } catch (err) {
    console.error(`[EMAIL] Failed to send order confirmation for #${order.id}: ${err.message}`);
  }
}

function getPolsiaConfig() {
  return {
    apiUrl: process.env.POLSIA_API_URL || 'https://polsia.com',
    apiKey: process.env.POLSIA_API_KEY
  };
}

/** Create a per-order Checkout Session via the Polsia API.
 *  Returns { url, sessionId } on success, null on failure (caller falls back to Payment Links). */
async function createPolsiaCheckoutSession({ orderId, items, amountUSD, customerEmail }) {
  const { apiUrl, apiKey } = getPolsiaConfig();
  if (!apiKey) return null;

  try {
    const appUrl = process.env.APP_ORIGIN || 'https://eagletechgolf.org';
    const successUrl = `${appUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}&orderId=${orderId}`;
    const cancelUrl = `${appUrl}/cart`;

    // Build line items from order — Stripe shows these individually on the checkout page
    const lineItems = items.map(item => ({
      name: item.name,
      amount: parseFloat((item.price * (item.quantity || 1)).toFixed(2)),
      quantity: 1
    }));

    const body = {
      name: 'EagleTech Golf',
      description: `Order #${orderId}`,
      success_url: successUrl,
      cancel_url: cancelUrl,
      client_reference_id: `order_${orderId}`,
      customer_email: customerEmail || undefined
    };

    // Use line_items when we have individual products, flat amount otherwise
    if (lineItems.length > 0) {
      body.line_items = lineItems;
    } else {
      body.amount = amountUSD;
    }

    const res = await fetch(`${apiUrl}/api/company-payments/create-checkout-session`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const errText = await res.text();
      console.log(`[CHECKOUT] Polsia session API ${res.status}: ${errText.substring(0, 200)}`);
      return null;
    }

    const data = await res.json();
    const url = data.url || data.checkout_url;
    const sessionId = data.session_id || data.id || null;

    if (url) {
      console.log(`[CHECKOUT] ✓ Polsia session created for order #${orderId}: ${url.substring(0, 60)}...`);
      return { url, sessionId };
    }
    return null;
  } catch (err) {
    console.error(`[CHECKOUT] Polsia session API error: ${err.message}`);
    return null;
  }
}


/** Extract payment_intent_id from Polsia verify response — checks multiple possible paths.
 *  The Polsia API response shape varies; this handles all known variations. */
function extractPaymentIntentId(data) {
  return data.payment_intent_id
    || data.payment?.payment_intent_id
    || data.payment_intent
    || data.payment?.payment_intent
    || data.session?.payment_intent
    || data.data?.payment_intent_id
    || data.data?.payment_intent
    || null;
}

/** Call Polsia verify API — returns { verified, paymentIntentId, clientReferenceId, customerEmail, rawData }
 *  Enhanced to extract all useful fields for order matching at redirect time. */
async function verifyWithPolsia(sessionId, context) {
  const empty = { verified: false, paymentIntentId: null, clientReferenceId: null, customerEmail: null, rawData: null };
  const { apiUrl, apiKey } = getPolsiaConfig();
  if (!apiKey) {
    console.log(`[VERIFY:${context}] No POLSIA_API_KEY — skipping`);
    return empty;
  }

  // Skip fake session IDs that can never verify via session lookup
  if (sessionId && !sessionId.startsWith('cs_')) {
    console.log(`[VERIFY:${context}] Non-cs_ session: ${sessionId.substring(0, 30)}... (will try email fallback)`);
    return empty;
  }

  try {
    const url = `${apiUrl}/api/company-payments/verify?session_id=${encodeURIComponent(sessionId)}`;
    const res = await fetch(url, {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });

    const status = res.status;
    const body = await res.text();

    let data;
    try { data = JSON.parse(body); } catch (e) {
      console.error(`[VERIFY:${context}] Non-JSON response (${status}): ${body.substring(0, 200)}`);
      return empty;
    }

    // Log the FULL response so we can see every available field
    console.log(`[VERIFY:${context}] Polsia response keys=${Object.keys(data).join(',')} verified=${data.verified} status=${status} body=${JSON.stringify(data).substring(0, 500)}`);

    const pi = extractPaymentIntentId(data);

    // Extract client_reference_id and customer_email from all known response paths
    const clientRef = data.client_reference_id
      || data.payment?.client_reference_id
      || data.session?.client_reference_id
      || data.data?.client_reference_id
      || null;

    const custEmail = data.customer_email
      || data.payment?.customer_email
      || data.session?.customer_email
      || data.data?.customer_email
      || null;

    if (data.verified) {
      console.log(`[VERIFY:${context}] ✓ VERIFIED session=${sessionId.substring(0, 20)}... PI=${pi} ref=${clientRef} email=${custEmail}`);
      return { verified: true, paymentIntentId: pi, clientReferenceId: clientRef, customerEmail: custEmail, rawData: data };
    }

    // Not verified but may have partial data — still extract what we can
    console.log(`[VERIFY:${context}] NOT verified session=${sessionId.substring(0, 20)}... PI=${pi} ref=${clientRef} email=${custEmail}`);
    return { verified: false, paymentIntentId: pi, clientReferenceId: clientRef, customerEmail: custEmail, rawData: data };
  } catch (err) {
    console.error(`[VERIFY:${context}] Error: ${err.message}`);
    return empty;
  }
}

/** Try to verify by customer email as fallback */
async function verifyByEmail(email, context) {
  const { apiUrl, apiKey } = getPolsiaConfig();
  if (!apiKey || !email) return { verified: false, paymentIntentId: null };

  try {
    const url = `${apiUrl}/api/company-payments/verify?email=${encodeURIComponent(email)}`;
    const res = await fetch(url, {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });

    const body = await res.text();
    let data;
    try { data = JSON.parse(body); } catch (e) {
      console.log(`[VERIFY:${context}] Email verify non-JSON (${res.status}): ${body.substring(0, 200)}`);
      return { verified: false, paymentIntentId: null };
    }

    console.log(`[VERIFY:${context}] Email verify email=${email} status=${res.status} verified=${data.verified} keys=${Object.keys(data).join(',')}`);

    const pi = extractPaymentIntentId(data);

    if (data.verified) {
      console.log(`[VERIFY:${context}] ✓ VERIFIED by email=${email} PI=${pi}`);
      return { verified: true, paymentIntentId: pi };
    }
    return { verified: false, paymentIntentId: pi };
  } catch (err) {
    console.error(`[VERIFY:${context}] Email verify error: ${err.message}`);
    return { verified: false, paymentIntentId: null };
  }
}

function findClosestLink(amountUSD) {
  let best = STRIPE_LINKS[0];
  let bestDiff = Math.abs(amountUSD - best.amount);
  for (const link of STRIPE_LINKS) {
    const diff = Math.abs(amountUSD - link.amount);
    if (diff < bestDiff) { bestDiff = diff; best = link; }
  }
  return best;
}

// ── POST /api/orders/:id/checkout ────────────────────────────────────

router.post('/api/orders/:id/checkout', async (req, res) => {
  try {
    const orderId = req.params.id;
    const { discount_code } = req.body;

    const orderResult = await pool.query('SELECT * FROM orders WHERE id = $1', [orderId]);
    if (orderResult.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = orderResult.rows[0];

    if (order.status === 'paid') {
      return res.json({ already_paid: true, message: 'Order already paid' });
    }

    // If order already has a real Stripe session, return it
    if (order.stripe_session_id && order.stripe_session_id.startsWith('cs_')) {
      return res.json({ orderId, sessionId: order.stripe_session_id, message: 'Checkout session already exists' });
    }

    // Calculate final total with discount if provided
    let finalTotalCents = order.total_cents;
    let discountApplied = null;

    if (discount_code) {
      const discountResult = await pool.query(
        `SELECT id, code, type, value, min_order_cents, max_uses, used_count, active, expires_at
         FROM discount_codes WHERE UPPER(code) = UPPER($1)`,
        [discount_code.trim()]
      );

      if (discountResult.rows.length === 0) {
        return res.status(400).json({ error: 'Invalid discount code' });
      }

      const discount = discountResult.rows[0];
      if (!discount.active) return res.status(400).json({ error: 'This discount code is no longer active' });
      if (discount.expires_at && new Date(discount.expires_at) < new Date()) return res.status(400).json({ error: 'This discount code has expired' });
      if (discount.max_uses && discount.used_count >= discount.max_uses) return res.status(400).json({ error: 'This discount code has reached its usage limit' });
      if (discount.min_order_cents && order.total_cents < discount.min_order_cents) {
        return res.status(400).json({ error: `Minimum order of $${(discount.min_order_cents / 100).toFixed(2)} required` });
      }

      let discountAmountCents = 0;
      if (discount.type === 'percentage') {
        discountAmountCents = Math.round((order.total_cents * discount.value) / 100);
      } else if (discount.type === 'fixed') {
        discountAmountCents = discount.value;
      }

      finalTotalCents = Math.max(0, order.total_cents - discountAmountCents);
      discountApplied = {
        code: discount.code, type: discount.type, value: discount.value,
        discount_amount_cents: discountAmountCents,
        discount_amount_usd: (discountAmountCents / 100).toFixed(2)
      };
      await pool.query('UPDATE discount_codes SET used_count = used_count + 1 WHERE id = $1', [discount.id]);
      console.log(`✓ Discount ${discount.code} applied: ${discountAmountCents} cents off`);
    }

    const itemsArray = Array.isArray(order.items) ? order.items : JSON.parse(order.items || '[]');
    const amountUSD = parseFloat((finalTotalCents / 100).toFixed(2));

    // Try creating a per-order Checkout Session via Polsia API first.
    // This displays "EagleTech Golf" as the merchant name on the Stripe page
    // and creates a unique session with exact line items (no amount rounding).
    let checkoutUrl, storedSessionId, stripeMethod;

    const polsiaSession = await createPolsiaCheckoutSession({
      orderId, items: itemsArray, amountUSD, customerEmail: order.customer_email
    });

    if (polsiaSession) {
      checkoutUrl = polsiaSession.url;
      storedSessionId = polsiaSession.sessionId || `polsia_session_order_${orderId}`;
      stripeMethod = 'polsia_checkout_session';
    } else {
      // Fallback: pre-created Payment Links (batch 3, 2026-05-09).
      // These inherit the Stripe account's business name which may show "EagleTechOS".
      const bestMatch = findClosestLink(amountUSD);
      const stripeUrl = new URL(bestMatch.url);
      stripeUrl.searchParams.set('prefilled_email', order.customer_email);
      stripeUrl.searchParams.set('client_reference_id', `order_${orderId}`);
      checkoutUrl = stripeUrl.toString();
      storedSessionId = `stripe_link_${bestMatch.amount}_order_${orderId}`;
      stripeMethod = 'polsia_tracked_link';
    }

    await pool.query(
      `UPDATE orders SET stripe_session_id = $1, total_cents = $2, updated_at = NOW() WHERE id = $3`,
      [storedSessionId, finalTotalCents, orderId]
    );

    console.log(`✓ Stripe checkout for order ${orderId}: $${amountUSD} [${stripeMethod}] sid=${(storedSessionId || '').substring(0, 30)}...`);

    // Track checkout event
    const ip = req.ip || req.connection.remoteAddress || '';
    const userAgent = req.headers['user-agent'] || '';
    const trackingSessionId = crypto.createHash('md5').update(ip + userAgent).digest('hex');

    trackEvent('checkout_start', {
      sessionId: trackingSessionId, userEmail: order.customer_email, pagePath: req.path,
      metadata: {
        order_id: orderId, total_cents: finalTotalCents,
        discount_applied: discountApplied ? discountApplied.code : null,
        items_count: itemsArray.length, stripe_method: stripeMethod
      }
    }).catch(err => console.error('Checkout start tracking failed:', err.message));

    res.json({
      orderId, sessionId: storedSessionId, checkoutUrl,
      amount: amountUSD,
      description: `Order #${orderId}: ${itemsArray.map(i => `${i.name} (qty: ${i.quantity})`).join(', ')}`,
      discount_applied: discountApplied,
      original_total_usd: (order.total_cents / 100).toFixed(2),
      final_total_usd: amountUSD
    });
  } catch (err) {
    console.error('Error creating checkout session:', err);
    res.status(500).json({ error: 'Failed to create checkout session' });
  }
});

// ── POST /api/orders/:id/verify-stripe-session ──────────────────────

router.post('/api/orders/:id/verify-stripe-session', async (req, res) => {
  try {
    const orderId = req.params.id;
    const { session_id } = req.body;

    if (!session_id || !session_id.startsWith('cs_')) {
      return res.status(400).json({ error: 'Valid Stripe session_id required (must start with cs_)' });
    }

    const orderResult = await pool.query('SELECT * FROM orders WHERE id = $1', [orderId]);
    if (orderResult.rows.length === 0) return res.status(404).json({ error: 'Order not found' });

    const order = orderResult.rows[0];
    if (order.status === 'completed' || order.status === 'paid') {
      return res.json({ success: true, status: order.status, already_completed: true });
    }

    // Verify via Polsia API with full diagnostic logging — destructure only what we need
    const { verified, paymentIntentId } = await verifyWithPolsia(session_id, `verify-session:order-${orderId}`);

    // Customer has a real cs_ session from Stripe redirect — mark as 'paid' at minimum.
    // Polsia verification upgrades to 'completed'.
    const newStatus = verified ? 'completed' : 'paid';

    // Always store the real Stripe session ID (replaces the fake stripe_link_xxx reference)
    await pool.query(
      `UPDATE orders
       SET stripe_session_id = $2,
           stripe_payment_intent_id = COALESCE($3, stripe_payment_intent_id),
           status = $4,
           updated_at = NOW()
       WHERE id = $1`,
      [orderId, session_id, paymentIntentId, newStatus]
    );

    // ALWAYS fire order_complete — the customer completed Stripe checkout.
    // Previously gated on verified===true which caused zero events.
    trackEvent('order_complete', {
      sessionId: session_id, userEmail: order.customer_email,
      pagePath: '/api/orders/verify-stripe-session',
      metadata: {
        order_id: orderId, total_cents: order.total_cents,
        confirmation_method: verified ? 'stripe_session_verified' : 'stripe_session_stored',
        payment_intent_id: paymentIntentId,
        polsia_verified: verified
      }
    }).catch(err => console.error('Order complete tracking failed:', err.message));

    console.log(`✓ Order #${orderId} → ${newStatus}: session=${session_id.substring(0, 20)}... verified=${verified} PI=${paymentIntentId}`);

    res.json({
      success: true, verified,
      status: newStatus,
      payment_intent_id: paymentIntentId,
      message: verified ? 'Payment verified and order completed!' : 'Payment recorded — verification pending.'
    });
  } catch (err) {
    console.error('Error verifying stripe session:', err);
    res.status(500).json({ error: 'Failed to verify payment session' });
  }
});

// ── POST /api/orders/:id/confirm-payment ────────────────────────────

router.post('/api/orders/:id/confirm-payment', async (req, res) => {
  try {
    const orderId = req.params.id;

    const orderResult = await pool.query('SELECT * FROM orders WHERE id = $1', [orderId]);
    if (orderResult.rows.length === 0) return res.status(404).json({ error: 'Order not found' });

    const order = orderResult.rows[0];
    if (order.status === 'completed' || order.status === 'paid') {
      return res.json({ success: true, status: order.status, message: 'Order already completed' });
    }
    if (order.status !== 'pending') {
      return res.status(400).json({ error: `Cannot confirm order in ${order.status} status` });
    }

    // Attempt Polsia verification if we have a real session ID
    let paymentIntentId = null;
    let verifiedByPolsia = false;

    if (order.stripe_session_id && order.stripe_session_id.startsWith('cs_')) {
      const result = await verifyWithPolsia(order.stripe_session_id, `confirm:order-${orderId}`);
      verifiedByPolsia = result.verified;
      paymentIntentId = result.paymentIntentId;
    }

    // Mark order as completed (trust-based self-confirm, optionally Polsia-verified)
    await pool.query(
      `UPDATE orders SET status = 'completed', stripe_payment_intent_id = COALESCE($2, stripe_payment_intent_id), updated_at = NOW() WHERE id = $1`,
      [orderId, paymentIntentId]
    );

    const confirmMethod = verifiedByPolsia ? 'polsia_verified' : 'customer_self_confirm';
    console.log(`✓ Order #${orderId} confirmed ($${(order.total_cents / 100).toFixed(2)}) [${confirmMethod}]`);

    const ip = req.ip || req.connection.remoteAddress || '';
    const userAgent = req.headers['user-agent'] || '';
    const sessionId = crypto.createHash('md5').update(ip + userAgent).digest('hex');

    trackEvent('order_complete', {
      sessionId, userEmail: order.customer_email, pagePath: '/api/orders/confirm-payment',
      metadata: {
        order_id: orderId, total_cents: order.total_cents,
        items_count: Array.isArray(order.items) ? order.items.length : JSON.parse(order.items || '[]').length,
        confirmation_method: confirmMethod, polsia_verified: verifiedByPolsia
      }
    }).catch(err => console.error('Order complete tracking failed:', err.message));

    res.json({
      success: true, status: 'completed', orderId,
      total_usd: (order.total_cents / 100).toFixed(2),
      verified: verifiedByPolsia,
      message: 'Payment confirmed! Thank you for your order.'
    });
  } catch (err) {
    console.error('Error confirming payment:', err);
    res.status(500).json({ error: 'Failed to confirm payment' });
  }
});

// ── GET /api/orders/by-session — look up order by Stripe session ID ─

router.get('/api/orders/by-session', async (req, res) => {
  try {
    const sessionId = req.query.session_id;
    if (!sessionId) return res.status(400).json({ error: 'session_id required' });

    const result = await pool.query(
      'SELECT id, status, customer_email, items, total_cents, created_at FROM orders WHERE stripe_session_id = $1 LIMIT 1',
      [sessionId]
    );

    if (result.rows.length === 0) return res.status(404).json({ error: 'No order found for this session' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error looking up order by session:', err);
    res.status(500).json({ error: 'Failed to look up order' });
  }
});

// ── GET /checkout/success — SYNCHRONOUS redirect-time payment capture ────
// This is the PRIMARY path for capturing payment_intent_id.
// When Stripe redirects the customer here after payment, the server calls
// the Polsia verify API FIRST (before order matching) to extract payment data,
// then uses client_reference_id from the API response to find the order.
// This approach works for BOTH Polsia checkout sessions AND pre-created payment links.
// DO NOT add webhooks or background jobs for this — this is the only reliable path.

router.get('/checkout/success', async (req, res) => {
  const sessionId = req.query.session_id;
  const orderId = req.query.order_id || req.query.orderId;

  console.log(`[SUCCESS PAGE] Hit: sessionId=${sessionId ? sessionId.substring(0, 30) + '...' : 'none'} orderId=${orderId || 'none'}`);

  // If we have a real Stripe session ID, do synchronous server-side capture
  if (sessionId && sessionId.startsWith('cs_')) {
    try {
      // STEP 1: Call Polsia verify API FIRST to get payment data + order identity.
      // Previous code matched the order first, then verified — but order matching
      // failed because DB had stripe_link_* while URL had cs_*. By verifying first,
      // we get client_reference_id from the API to reliably find the order.
      const verifyResult = await verifyWithPolsia(sessionId, `success-redirect`);
      let { verified, paymentIntentId, clientReferenceId, customerEmail } = verifyResult;

      // Fallback: Polsia verify may not yet know about this session (async propagation lag).
      // Try a direct session lookup to get client_reference_id.
      if (!clientReferenceId && !customerEmail) {
        const directResult = await lookupSessionDirectly(sessionId, `success-redirect`);
        if (directResult) {
          clientReferenceId = directResult.clientReferenceId;
          customerEmail = directResult.customerEmail;
          console.log(`[SUCCESS PAGE] Direct lookup enriched: ref=${clientReferenceId} email=${customerEmail}`);
        }
      }

      console.log(`[SUCCESS PAGE] Verify result: verified=${verified} PI=${paymentIntentId} ref=${clientReferenceId} email=${customerEmail}`);

      // STEP 2: Find the order using multiple strategies (in priority order)
      let order = null;
      let matchMethod = 'none';

      // Strategy 1: orderId from URL params (set by createPolsiaCheckoutSession success_url)
      if (orderId) {
        const r = await pool.query('SELECT id, status, customer_email, total_cents FROM orders WHERE id = $1 LIMIT 1', [orderId]);
        if (r.rows.length > 0) { order = r.rows[0]; matchMethod = 'url_param'; }
      }

      // Strategy 2: client_reference_id from Polsia verify response (format: "order_123")
      if (!order && clientReferenceId) {
        const refMatch = clientReferenceId.match(/order_(\d+)/);
        if (refMatch) {
          const refOrderId = refMatch[1];
          const r = await pool.query('SELECT id, status, customer_email, total_cents FROM orders WHERE id = $1 LIMIT 1', [refOrderId]);
          if (r.rows.length > 0) { order = r.rows[0]; matchMethod = 'client_reference_id'; }
        }
      }

      // Strategy 3: match by session_id already stored in DB (if a previous visit stored it)
      if (!order) {
        const r = await pool.query('SELECT id, status, customer_email, total_cents FROM orders WHERE stripe_session_id = $1 LIMIT 1', [sessionId]);
        if (r.rows.length > 0) { order = r.rows[0]; matchMethod = 'session_id_match'; }
      }

      // Strategy 4: match by customer email from verify response
      if (!order && customerEmail) {
        const r = await pool.query(
          `SELECT id, status, customer_email, total_cents FROM orders
           WHERE customer_email = $1 AND status IN ('pending', 'paid')
           ORDER BY created_at DESC LIMIT 1`, [customerEmail]
        );
        if (r.rows.length > 0) { order = r.rows[0]; matchMethod = 'customer_email'; }
      }

      // Strategy 5: find most recent pending order with a stripe_link_ session
      if (!order) {
        const r = await pool.query(
          `SELECT id, status, customer_email, total_cents FROM orders
           WHERE status = 'pending' AND stripe_session_id LIKE 'stripe_link_%'
           ORDER BY created_at DESC LIMIT 1`
        );
        if (r.rows.length > 0) { order = r.rows[0]; matchMethod = 'latest_pending_fallback'; }
      }

      console.log(`[SUCCESS PAGE] Order match: ${order ? '#' + order.id : 'NOT FOUND'} via ${matchMethod}`);

      // STEP 3: Update the order with payment data — the critical write
      if (order) {
        const alreadyDone = order.status === 'completed' || order.status === 'paid';

        if (!alreadyDone) {
          // Customer returned from Stripe with a real session — mark as paid/completed.
          const newStatus = verified ? 'completed' : 'paid';

          await pool.query(
            `UPDATE orders
             SET stripe_session_id = $2,
                 stripe_payment_intent_id = COALESCE($3, stripe_payment_intent_id),
                 status = $4,
                 updated_at = NOW()
             WHERE id = $1`,
            [order.id, sessionId, paymentIntentId, newStatus]
          );

          console.log(`[SUCCESS PAGE] ✓ Order #${order.id} → ${newStatus}: PI=${paymentIntentId} match=${matchMethod}`);

          // Send order confirmation email (fire-and-forget)
          sendOrderConfirmationEmail(order, paymentIntentId).catch(err =>
            console.error('[SUCCESS PAGE] Order email failed:', err.message)
          );

          // Fire order_complete event unconditionally
          trackEvent('order_complete', {
            sessionId, pagePath: '/checkout/success',
            userEmail: order.customer_email,
            metadata: {
              order_id: order.id, total_cents: order.total_cents,
              confirmation_method: `redirect_capture_${matchMethod}`,
              payment_intent_id: paymentIntentId,
              polsia_verified: verified
            }
          }).catch(err => console.error('[SUCCESS PAGE] tracking failed:', err.message));
        } else if (!order.stripe_payment_intent_id && paymentIntentId) {
          // Order already paid/completed but missing PI — backfill it now
          await pool.query(
            `UPDATE orders SET stripe_payment_intent_id = $2, stripe_session_id = COALESCE($3, stripe_session_id), updated_at = NOW() WHERE id = $1`,
            [order.id, paymentIntentId, sessionId]
          );
          console.log(`[SUCCESS PAGE] ✓ Backfilled PI on order #${order.id}: ${paymentIntentId}`);
        }

        // Redirect with orderId so thank-you page JS can display the order
        if (!orderId) {
          return res.redirect(`/checkout/success?session_id=${encodeURIComponent(sessionId)}&orderId=${order.id}`);
        }
      } else {
        // No order found — log for debugging but still show thank-you page
        console.log(`[SUCCESS PAGE] ⚠ No order matched for session=${sessionId.substring(0, 25)}... Storing session for manual recovery.`);
      }
    } catch (err) {
      console.error('[SUCCESS PAGE] Server-side capture error:', err.message);
      // Fall through to serve the page — don't break UX
    }
  }

  // Serve the thank-you page with APP_ORIGIN injected.
  // Without APP_ORIGIN, client-side fetch calls hit the Polsia proxy instead
  // of the real app, silently breaking verify-stripe-session and order display.
  const thankYouPath = path.join(__dirname, '..', 'public', 'thank-you.html');
  if (fs.existsSync(thankYouPath)) {
    let html = fs.readFileSync(thankYouPath, 'utf8');
    const appOrigin = process.env.APP_ORIGIN || '';
    if (appOrigin) {
      html = html.replace('<head>', `<head><script>window.APP_ORIGIN=${JSON.stringify(appOrigin)};</script>`);
    }
    res.type('html').send(html);
  } else {
    res.status(404).json({ error: 'Success page not found' });
  }
});

// Checkout payment page — intermediary for popup-blocked mobile flow
router.get('/checkout/pay', (req, res) => {
  const payPath = path.join(__dirname, '..', 'public', 'checkout-pay.html');
  if (!fs.existsSync(payPath)) {
    return res.redirect('/catalog');
  }
  const appOrigin = process.env.APP_ORIGIN || '';
  let html = fs.readFileSync(payPath, 'utf8');
  if (appOrigin) {
    html = html.replace('<head>', `<head><script>window.APP_ORIGIN=${JSON.stringify(appOrigin)};</script>`);
  }
  res.type('html').send(html);
});

// ── Background payment verification ─────────────────────────────────

async function verifyPendingOrders() {
  const { apiKey } = getPolsiaConfig();

  if (!apiKey) {
    console.log('[VERIFY] No POLSIA_API_KEY — skipping payment verification');
    return { verified: 0, checked: 0 };
  }

  try {
    // Auto-expire stale pending orders (>30 days) — abandoned carts and test data.
    // NEVER expire orders that have a real Stripe session (cs_) — they may have
    // completed payment but the capture is still pending. Expired test orders from
    // early 2026 are cleaned up here without risking real customer orders.
    const expired = await pool.query(`
      UPDATE orders SET status = 'cancelled', updated_at = NOW()
      WHERE status = 'pending'
        AND created_at < NOW() - INTERVAL '30 days'
        AND (stripe_session_id IS NULL OR NOT (stripe_session_id LIKE 'cs_%'))
      RETURNING id
    `);
    if (expired.rows.length > 0) {
      console.log(`[VERIFY] Expired ${expired.rows.length} old pending order(s): ${expired.rows.map(r => '#' + r.id).join(', ')}`);
    }

    // Check both 'pending' orders and 'paid' orders still missing payment_intent_id.
    // Cap at 5 verification attempts to prevent infinite loops on test orders that
    // will never complete (e.g. Stripe test emails, abandoned test carts).
    const result = await pool.query(`
      SELECT id, customer_email, stripe_session_id, stripe_payment_intent_id, total_cents, status, created_at,
             COALESCE(verification_attempts, 0) as verification_attempts
      FROM orders
      WHERE (
        status = 'pending'
          AND created_at < NOW() - INTERVAL '30 minutes'
          -- Skip pending orders that can never verify: no real Stripe session AND no PI.
          -- These are test/abandoned carts that auto-expire after 30 days anyway.
          AND (stripe_session_id LIKE 'cs_%' OR stripe_payment_intent_id IS NOT NULL)
      ) OR (
        status = 'paid'
          AND stripe_payment_intent_id IS NULL
          AND stripe_session_id LIKE 'cs_%'
          AND created_at < NOW() - INTERVAL '5 minutes'
      )
        AND COALESCE(verification_attempts, 0) < 5
      ORDER BY created_at ASC
      LIMIT 20
    `);

    const pendingOrders = result.rows;
    if (pendingOrders.length === 0) return { verified: 0, checked: 0 };

    console.log(`[VERIFY] Checking ${pendingOrders.length} pending order(s)...`);

    let verified = 0;

    for (const order of pendingOrders) {
      try {
        let verifiedNow = false;
        let pi = null;

        // For 'paid' orders that just need payment_intent_id, try to get it
        if (order.status === 'paid' && !order.stripe_payment_intent_id) {
          if (order.stripe_session_id && order.stripe_session_id.startsWith('cs_')) {
            const sessionResult = await verifyWithPolsia(order.stripe_session_id, `bg-pi:order-${order.id}`);
            pi = sessionResult.paymentIntentId;
            if (pi) {
              await pool.query(
                `UPDATE orders SET status = 'completed', stripe_payment_intent_id = $2, updated_at = NOW() WHERE id = $1`,
                [order.id, pi]
              );
              console.log(`[VERIFY] ✓ Order #${order.id} (paid→completed) PI captured: ${pi}`);
              verified++;
            } else {
              // Try email fallback for PI
              const emailResult = await verifyByEmail(order.customer_email, `bg-pi-email:order-${order.id}`);
              if (emailResult.paymentIntentId) {
                await pool.query(
                  `UPDATE orders SET status = 'completed', stripe_payment_intent_id = $2, updated_at = NOW() WHERE id = $1`,
                  [order.id, emailResult.paymentIntentId]
                );
                console.log(`[VERIFY] ✓ Order #${order.id} PI captured via email: ${emailResult.paymentIntentId}`);
                verified++;
              }
            }
          }
          continue;
        }

        // For 'completed' orders that have a real cs_ session but are missing PI.
        // This catches order-22 and similar orders where the status was set to completed
        // but the payment_intent_id was never captured (e.g. the redirect capture happened
        // but PI wasn't in the Polsia response yet). Just backfill the PI, don't re-verify.
        if (order.status === 'completed' && !order.stripe_payment_intent_id && order.stripe_session_id && order.stripe_session_id.startsWith('cs_')) {
          const sessionResult = await verifyWithPolsia(order.stripe_session_id, `bg-pi-complete:order-${order.id}`);
          if (sessionResult.paymentIntentId) {
            await pool.query(
              `UPDATE orders SET stripe_payment_intent_id = $2, updated_at = NOW() WHERE id = $1 AND stripe_payment_intent_id IS NULL`,
              [order.id, sessionResult.paymentIntentId]
            );
            console.log(`[VERIFY] ✓ Order #${order.id} PI backfilled: ${sessionResult.paymentIntentId}`);
          }
          continue;
        }

        // For 'pending' orders: try session-based verification first
        if (order.stripe_session_id && order.stripe_session_id.startsWith('cs_')) {
          const sessionResult = await verifyWithPolsia(order.stripe_session_id, `bg:order-${order.id}`);
          if (sessionResult.verified) {
            await pool.query(
              `UPDATE orders SET status = 'completed', stripe_payment_intent_id = COALESCE($2, stripe_payment_intent_id), updated_at = NOW() WHERE id = $1`,
              [order.id, sessionResult.paymentIntentId]
            );
            console.log(`[VERIFY] ✓ Order #${order.id} auto-verified (PI: ${sessionResult.paymentIntentId})`);
            trackEvent('order_complete', {
              sessionId: order.stripe_session_id, userEmail: order.customer_email,
              pagePath: '/background-verify',
              metadata: { order_id: order.id, total_cents: order.total_cents, confirmation_method: 'background_polsia_verify' }
            }).catch(() => {});
            sendOrderConfirmationEmail(order, sessionResult.paymentIntentId).catch(() => {});
            verified++;
            continue;
          }
        }

        // For ALL pending orders (including stripe_link_ ones): try email-based verification
        if (order.customer_email) {
          const emailResult = await verifyByEmail(order.customer_email, `bg-email:order-${order.id}`);
          if (emailResult.verified) {
            await pool.query(
              `UPDATE orders SET status = 'completed', stripe_payment_intent_id = COALESCE($2, stripe_payment_intent_id), updated_at = NOW() WHERE id = $1`,
              [order.id, emailResult.paymentIntentId]
            );
            console.log(`[VERIFY] ✓ Order #${order.id} auto-verified by email (PI: ${emailResult.paymentIntentId})`);
            trackEvent('order_complete', {
              sessionId: order.stripe_session_id || 'background_verify', userEmail: order.customer_email,
              pagePath: '/background-verify',
              metadata: { order_id: order.id, total_cents: order.total_cents, confirmation_method: 'background_email_verify' }
            }).catch(() => {});
            sendOrderConfirmationEmail(order, emailResult.paymentIntentId).catch(() => {});
            verified++;
          }
        }
      } catch (orderErr) {
        console.error(`[VERIFY] Error checking order #${order.id}: ${orderErr.message}`);
      }
    }

    // Increment verification_attempts for all orders checked (even unverified ones).
    // This caps retry loops so test orders stop being hammered after 5 attempts.
    const checkedIds = pendingOrders.map(o => o.id);
    if (checkedIds.length > 0) {
      await pool.query(
        `UPDATE orders SET verification_attempts = COALESCE(verification_attempts, 0) + 1 WHERE id = ANY($1)`,
        [checkedIds]
      );
    }

    console.log(`[VERIFY] Done. Verified: ${verified}/${pendingOrders.length}`);
    return { verified, checked: pendingOrders.length };
  } catch (err) {
    console.error('[VERIFY] Fatal error:', err.message);
    return { verified: 0, checked: 0, error: err.message };
  }
}

// Admin/cron triggers for manual verification
router.post('/api/admin/verify-payments', async (req, res) => {
  try {
    const result = await verifyPendingOrders();
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('[ADMIN] Verify payments error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/api/cron/verify-payments', async (req, res) => {
  try {
    const result = await verifyPendingOrders();
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('[CRON] Verify payments error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── POST /api/admin/backfill-payment-intents — one-time backfill ─────
// For orders that have real cs_ session IDs but missing payment_intent_id.
// Calls Polsia verify API for each and populates the PI if available.

router.post('/api/admin/backfill-payment-intents', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, stripe_session_id, customer_email, status
       FROM orders
       WHERE stripe_session_id LIKE 'cs_%'
         AND stripe_payment_intent_id IS NULL
       ORDER BY id`
    );

    if (result.rows.length === 0) {
      return res.json({ success: true, message: 'No orders need backfill', updated: 0 });
    }

    console.log(`[BACKFILL] Found ${result.rows.length} orders with cs_ sessions missing PI`);
    let updated = 0;

    for (const order of result.rows) {
      const { verified, paymentIntentId } = await verifyWithPolsia(order.stripe_session_id, `backfill:order-${order.id}`);

      if (paymentIntentId) {
        await pool.query(
          `UPDATE orders SET stripe_payment_intent_id = $2, updated_at = NOW() WHERE id = $1`,
          [order.id, paymentIntentId]
        );
        console.log(`[BACKFILL] ✓ Order #${order.id} PI=${paymentIntentId}`);
        updated++;
      } else {
        // Try email fallback
        const emailResult = await verifyByEmail(order.customer_email, `backfill-email:order-${order.id}`);
        if (emailResult.paymentIntentId) {
          await pool.query(
            `UPDATE orders SET stripe_payment_intent_id = $2, updated_at = NOW() WHERE id = $1`,
            [order.id, emailResult.paymentIntentId]
          );
          console.log(`[BACKFILL] ✓ Order #${order.id} PI via email=${emailResult.paymentIntentId}`);
          updated++;
        }
      }
    }

    console.log(`[BACKFILL] Done. Updated: ${updated}/${result.rows.length}`);
    res.json({ success: true, checked: result.rows.length, updated });
  } catch (err) {
    console.error('[BACKFILL] Error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Export the router and the background verification function
module.exports = router;
module.exports.verifyPendingOrders = verifyPendingOrders;
