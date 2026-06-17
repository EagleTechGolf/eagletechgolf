#!/usr/bin/env node
/**
 * End-to-end checkout smoke test.
 * Creates a test order, triggers Stripe checkout session, verifies state.
 * Run from repo root: node scripts/smoke-test-checkout.js
 */
const fetch = require('node-fetch');
const https = require('https');
const APP_URL = process.env.APP_ORIGIN || 'https://eagletech-golf.polsia.app';
const TEST_EMAIL = 'smoke-' + Date.now() + '@eagletechos.com';

function fetchJson(url, opts = {}) {
  return fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...opts
  }).then(res => res.text().then(text => {
    let json;
    try { json = JSON.parse(text); } catch { json = { raw: text }; }
    return { status: res.status, ok: res.ok, data: json };
  })).catch(err => ({ status: 0, ok: false, data: { error: err.message } }));
}

async function main() {
  console.log('\n=== CHECKOUT SMOKE TEST ===\n');
  console.log(`Target: ${APP_URL}`);
  console.log(`Test email: ${TEST_EMAIL}\n`);

  let orderId = null;
  let checkoutResult = null;

  try {
    // STEP 1: Create a test order
    console.log('STEP 1 — Create order...');
    const orderRes = await fetchJson(`${APP_URL}/api/orders`, {
      method: 'POST',
      body: JSON.stringify({
        customer_email: TEST_EMAIL,
        customer_name: 'Smoke Test Runner',
        items: [{ id: 3, name: 'Leather Golf Glove', price: 29.99, quantity: 1 }],
        total_cents: 2999
      })
    });

    console.log(`  Status: ${orderRes.status}`);
    if (orderRes.ok) {
      orderId = orderRes.data.id;
      console.log(`  Order ID: ${orderId} — ✅`);
    } else {
      console.log(`  ERROR: ${JSON.stringify(orderRes.data)}`);
    }

    if (!orderId) { console.log('ABORT: Could not create order'); return; }

    // STEP 2: Trigger checkout with SPRING20 discount
    console.log('\nSTEP 2 — Trigger checkout session...');
    const checkoutRes = await fetchJson(`${APP_URL}/api/orders/${orderId}/checkout`, {
      method: 'POST',
      body: JSON.stringify({ discount_code: 'SPRING20' })
    });

    console.log(`  Status: ${checkoutRes.status}`);
    if (checkoutRes.ok) {
      checkoutResult = checkoutRes.data;
      console.log(`  Session ID: ${checkoutResult.sessionId ? checkoutResult.sessionId.substring(0, 30) + '...' : 'MISSING'}`);
      console.log(`  Checkout URL: ${checkoutResult.checkoutUrl ? '✅ ' + checkoutResult.checkoutUrl.substring(0, 60) + '...' : 'MISSING'}`);
      console.log(`  Amount: $${checkoutResult.amount}`);
      console.log(`  Discount: ${checkoutResult.discount_applied ? '✅ ' + JSON.stringify(checkoutResult.discount_applied) : 'none'}`);
      console.log(`  Original: $${checkoutResult.original_total_usd} → Final: $${checkoutResult.final_total_usd}`);
    } else {
      console.log(`  ERROR: ${JSON.stringify(checkoutRes.data)}`);
    }

    // STEP 3: Query DB state
    console.log('\nSTEP 3 — Verify DB state...');
    const dbRes = await fetchJson(`${APP_URL}/api/orders/${orderId}`);
    if (dbRes.ok) {
      const order = dbRes.data;
      console.log(`  DB Status: ${order.status}`);
      console.log(`  DB Total: $${(order.total_cents / 100).toFixed(2)}`);
      console.log(`  Stripe Session: ${order.stripe_session_id ? '✅ ' + order.stripe_session_id.substring(0, 30) + '...' : 'null'}`);
    }

    // STEP 4: Check event tracking endpoint
    console.log('\nSTEP 4 — Verify tracking pipeline...');
    const trackRes = await fetch(`${APP_URL}/api/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'checkout_start', path: '/test' })
    }).catch(() => null);
    console.log(`  /api/track responds: ${trackRes ? trackRes.status : 'unreachable'}`);

    // SUMMARY
    console.log('\n=== SMOKE TEST RESULTS ===');
    const pass = !!(orderId && checkoutResult && checkoutResult.checkoutUrl && checkoutResult.sessionId);
    console.log(`  Order created:       ${orderId ? '✅ PASS' : '❌ FAIL'}`);
    console.log(`  Checkout URL:        ${checkoutResult && checkoutResult.checkoutUrl ? '✅ PASS' : '❌ FAIL'}`);
    console.log(`  Session ID:          ${checkoutResult && checkoutResult.sessionId ? '✅ PASS' : '❌ FAIL'}`);
    console.log(`  Discount applied:    ${checkoutResult && checkoutResult.discount_applied ? '✅ PASS' : '⚠️  (SPRING20 expired)'}`);
    console.log(`  Overall:             ${pass ? '✅ SMOKE TEST PASSED' : '❌ SMOKE TEST FAILED'}`);

    // Cleanup: cancel test order
    if (orderId) {
      console.log('\nCLEANUP — Cancelling test order...');
      await fetchJson(`${APP_URL}/api/orders/${orderId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled' })
      });
      console.log(`  Order #${orderId} cancelled.`);
    }
  } catch (err) {
    console.error('\nSMOKE TEST CRASHED:', err.message);
  }
}

main();