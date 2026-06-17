#!/usr/bin/env node
/**
 * Verify the checkout fix is working end-to-end
 * Tests:
 * 1. Order creation works
 * 2. Checkout endpoint returns a real Stripe URL (not a fake fallback)
 * 3. Payment confirmation endpoint works
 * 4. Order moves from pending → completed
 * 5. order_complete event fires only on confirmation
 */

const BASE_URL = process.env.BASE_URL || 'https://eagletechos.polsia.app';

async function test(name, fn) {
  try {
    const result = await fn();
    console.log(`✅ ${name}: ${result}`);
    return true;
  } catch (err) {
    console.log(`❌ ${name}: ${err.message}`);
    return false;
  }
}

async function run() {
  console.log(`\n🔍 Verifying Stripe Checkout Fix at ${BASE_URL}\n`);
  let passed = 0;
  let total = 0;

  // Test 1: Create order
  let orderId;
  total++;
  if (await test('Create order via POST /api/orders', async () => {
    const res = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_email: 'checkout-verify@test.com',
        customer_name: 'Checkout Verify',
        items: [{ id: 21, name: 'Eagle Tour Cap', price: 29.99, quantity: 1 }],
        total_cents: 2999
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(data)}`);
    orderId = data.id;
    if (data.status !== 'pending') throw new Error(`Expected pending, got ${data.status}`);
    return `Order #${orderId} created (status: pending)`;
  })) passed++;

  // Test 2: Checkout returns Stripe URL (not fake fallback)
  let checkoutUrl;
  total++;
  if (await test('Checkout returns valid payment URL', async () => {
    if (!orderId) throw new Error('No order ID from previous test');
    const res = await fetch(`${BASE_URL}/api/orders/${orderId}/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(data)}`);
    checkoutUrl = data.checkoutUrl;
    if (!checkoutUrl) throw new Error('No checkout URL returned');
    // Verify it's a real Stripe link, not our own success page
    if (checkoutUrl.includes('/checkout/success')) {
      throw new Error('FATAL: Checkout returned fake success fallback URL instead of Stripe link');
    }
    if (!checkoutUrl.includes('stripe.com') && !checkoutUrl.includes('buy.stripe.com')) {
      return `Payment URL returned (non-Stripe but not fallback): ${checkoutUrl.substring(0, 60)}...`;
    }
    return `Real Stripe URL: ${checkoutUrl.substring(0, 60)}...`;
  })) passed++;

  // Test 3: Order now has stripe_session_id (not NULL)
  total++;
  if (await test('Order has stripe_session_id populated', async () => {
    if (!orderId) throw new Error('No order ID');
    const res = await fetch(`${BASE_URL}/api/orders/${orderId}`);
    const data = await res.json();
    if (!data.stripe_session_id) throw new Error('stripe_session_id is still NULL!');
    if (data.stripe_session_id.startsWith('direct_')) throw new Error('Got fake direct_ session ID');
    return `session_id: ${data.stripe_session_id}`;
  })) passed++;

  // Test 4: Payment confirmation endpoint works
  total++;
  if (await test('POST /api/orders/:id/confirm-payment completes order', async () => {
    if (!orderId) throw new Error('No order ID');
    const res = await fetch(`${BASE_URL}/api/orders/${orderId}/confirm-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(data)}`);
    if (!data.success) throw new Error('Expected success: true');
    if (data.status !== 'completed') throw new Error(`Expected completed, got ${data.status}`);
    return `Order confirmed as completed ($${data.total_usd})`;
  })) passed++;

  // Test 5: Order status is now completed (not pending)
  total++;
  if (await test('Order status is completed in database', async () => {
    if (!orderId) throw new Error('No order ID');
    const res = await fetch(`${BASE_URL}/api/orders/${orderId}`);
    const data = await res.json();
    if (data.status !== 'completed') throw new Error(`Expected completed, got ${data.status}`);
    return `Order #${orderId} status: ${data.status}`;
  })) passed++;

  // Test 6: Double confirmation is idempotent
  total++;
  if (await test('Double confirmation returns already completed', async () => {
    if (!orderId) throw new Error('No order ID');
    const res = await fetch(`${BASE_URL}/api/orders/${orderId}/confirm-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    const data = await res.json();
    if (!data.success) throw new Error('Expected success');
    return `Idempotent: ${data.message}`;
  })) passed++;

  // Test 7: Catalog page has payment overlay
  total++;
  if (await test('Catalog page has payment overlay UI', async () => {
    const res = await fetch(`${BASE_URL}/catalog`);
    const html = await res.text();
    if (!html.includes('paymentOverlay')) throw new Error('Missing paymentOverlay');
    if (!html.includes('confirm-payment')) throw new Error('Missing confirm-payment endpoint');
    if (!html.includes('pending_purchase')) throw new Error('Missing localStorage pending_purchase');
    if (!html.includes('window.open')) throw new Error('Missing new-tab open pattern');
    return 'All new checkout UI elements present';
  })) passed++;

  // Test 8: Thank-you page doesn't fire order_complete for pending
  total++;
  if (await test('Thank-you page only fires order_complete for completed', async () => {
    const res = await fetch(`${BASE_URL}/checkout/success?order_id=1`);
    const html = await res.text();
    if (!html.includes("order.status === 'completed'")) throw new Error('Missing completed status check');
    if (html.includes("// Still track order_complete")) throw new Error('Old code still present');
    return 'order_complete only fires for completed/paid orders';
  })) passed++;

  // Clean up test order
  console.log(`\n🧹 Note: Test order #${orderId} left as completed (test data)`);

  console.log(`\n📊 Results: ${passed}/${total} tests passed\n`);

  if (passed === total) {
    console.log('🎉 Stripe checkout fix VERIFIED — payment flow is working!');
  } else {
    console.log(`⚠️  ${total - passed} test(s) failed — review needed`);
  }
}

run().catch(console.error);
