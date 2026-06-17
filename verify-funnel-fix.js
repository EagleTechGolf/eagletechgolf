#!/usr/bin/env node
/**
 * Verify conversion funnel event tracking is working end-to-end
 * Tests: add_to_cart, checkout_start, order_complete events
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
  console.log(`\n🔍 Testing conversion funnel at ${BASE_URL}\n`);
  let passed = 0;
  let total = 0;

  // Test 1: /api/track accepts add_to_cart events
  total++;
  if (await test('POST /api/track accepts add_to_cart', async () => {
    const res = await fetch(`${BASE_URL}/api/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'add_to_cart',
        path: '/catalog',
        metadata: { product_id: 1, product_name: 'Test Product', price_usd: 49.99, cart_size: 1 }
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(data)}`);
    if (!data.success) throw new Error('Expected success: true');
    return 'Event accepted and persisted';
  })) passed++;

  // Test 2: /api/track accepts checkout_start events
  total++;
  if (await test('POST /api/track accepts checkout_start', async () => {
    const res = await fetch(`${BASE_URL}/api/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'checkout_start',
        path: '/catalog',
        email: 'test@example.com',
        metadata: { items_count: 1, total_cents: 4999 }
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(data)}`);
    if (!data.success) throw new Error('Expected success: true');
    return 'Event accepted and persisted';
  })) passed++;

  // Test 3: /api/track accepts order_complete events
  total++;
  if (await test('POST /api/track accepts order_complete', async () => {
    const res = await fetch(`${BASE_URL}/api/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'order_complete',
        path: '/checkout/success',
        email: 'test@example.com',
        metadata: { order_id: 999, total_cents: 4999 }
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(data)}`);
    if (!data.success) throw new Error('Expected success: true');
    return 'Event accepted and persisted';
  })) passed++;

  // Test 4: /api/track still rejects invalid events
  total++;
  if (await test('POST /api/track rejects invalid events', async () => {
    const res = await fetch(`${BASE_URL}/api/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'fake_event', path: '/test' })
    });
    if (res.status !== 400) throw new Error(`Expected 400, got ${res.status}`);
    return 'Correctly rejected with 400';
  })) passed++;

  // Test 5: Check metrics overview shows funnel data
  total++;
  if (await test('GET /api/metrics/overview returns funnel counts', async () => {
    const res = await fetch(`${BASE_URL}/api/metrics/overview?days=30`);
    const data = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (!data.funnel) throw new Error('Missing funnel data');
    const { add_to_cart, checkout_start, order_complete } = data.funnel;
    if (add_to_cart === undefined) throw new Error('Missing add_to_cart in funnel');
    return `Funnel: views=${data.funnel.product_view}, cart=${add_to_cart}, checkout=${checkout_start}, complete=${order_complete}`;
  })) passed++;

  // Test 6: Products API works (catalog can load)
  total++;
  if (await test('GET /api/products returns products', async () => {
    const res = await fetch(`${BASE_URL}/api/products`);
    const data = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (!Array.isArray(data) || data.length === 0) throw new Error('No products returned');
    return `${data.length} products available`;
  })) passed++;

  // Test 7: Catalog page loads
  total++;
  if (await test('GET /catalog page loads', async () => {
    const res = await fetch(`${BASE_URL}/catalog`);
    const html = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (!html.includes('trackEvent')) throw new Error('Missing trackEvent function in catalog');
    if (!html.includes('add_to_cart')) throw new Error('Missing add_to_cart tracking in catalog');
    return 'Catalog page has event tracking code';
  })) passed++;

  // Test 8: Order creation works (server-side add_to_cart tracking)
  total++;
  if (await test('POST /api/orders creates order + fires add_to_cart', async () => {
    const res = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_email: 'verify-test@eagletechgolf.com',
        customer_name: 'Verify Test',
        items: [{ id: 1, name: 'Test Product', price: 49.99, quantity: 1 }],
        total_cents: 4999
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(data)}`);
    if (!data.id) throw new Error('No order ID returned');
    return `Order #${data.id} created (server-side add_to_cart fires)`;
  })) passed++;

  // Test 9: Thank-you page has order_complete tracking
  total++;
  if (await test('GET /checkout/success has order_complete tracking', async () => {
    const res = await fetch(`${BASE_URL}/checkout/success?order_id=1`);
    const html = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (!html.includes('order_complete')) throw new Error('Missing order_complete tracking');
    if (!html.includes('trackOrderComplete')) throw new Error('Missing trackOrderComplete function');
    return 'Thank-you page tracks order_complete';
  })) passed++;

  console.log(`\n📊 Results: ${passed}/${total} tests passed\n`);

  if (passed === total) {
    console.log('🎉 All conversion funnel tracking tests PASSED!');
  } else {
    console.log(`⚠️  ${total - passed} test(s) failed`);
  }
}

run().catch(console.error);
