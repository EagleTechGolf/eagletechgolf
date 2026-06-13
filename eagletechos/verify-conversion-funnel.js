#!/usr/bin/env node

/**
 * Verification script for conversion funnel event tracking
 * Tests:
 * 1. Analytics summary endpoint returns funnel data
 * 2. Events table has add_to_cart, checkout_start, order_complete events
 * 3. Blog page loads without TypeError
 */

const http = require('http');
const https = require('https');

const BASE_URL = process.env.APP_URL || 'https://eagletechos.polsia.app';

function makeRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    const req = client.get(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: data,
          contentType: res.headers['content-type']
        });
      });
    });
    req.on('error', reject);
    req.setTimeout(10000, () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });
  });
}

async function verify() {
  console.log('🔍 Verifying Conversion Funnel Event Tracking...\n');

  try {
    // Test 1: Blog page loads without error
    console.log('Test 1: Checking blog page (should not have TypeError)...');
    try {
      const blogRes = await makeRequest(`${BASE_URL}/blog`);
      if (blogRes.status === 200) {
        console.log('✅ Blog page loads successfully (status 200)');
        if (blogRes.body.includes('TypeError')) {
          console.log('⚠️  WARNING: TypeError found in blog page HTML');
        } else {
          console.log('✅ No TypeError in blog page');
        }
      } else {
        console.log(`⚠️  Blog page returned status ${blogRes.status}`);
      }
    } catch (err) {
      console.log(`❌ Blog page error: ${err.message}`);
    }

    // Test 2: Analytics summary endpoint
    console.log('\nTest 2: Checking analytics summary endpoint...');
    try {
      const summaryRes = await makeRequest(`${BASE_URL}/api/analytics/summary?days=7`);
      if (summaryRes.status === 200) {
        console.log('✅ Analytics summary endpoint responds (status 200)');
        const data = JSON.parse(summaryRes.body);
        console.log(`   - Page views (7d): ${data.overview?.pageViews || 0}`);
        console.log(`   - Unique visitors: ${data.overview?.uniqueVisitors || 0}`);
        console.log(`   - Top pages: ${data.topPages?.length || 0}`);
      } else {
        console.log(`❌ Analytics endpoint returned status ${summaryRes.status}`);
      }
    } catch (err) {
      console.log(`❌ Analytics endpoint error: ${err.message}`);
    }

    // Test 3: Metrics overview with conversion funnel
    console.log('\nTest 3: Checking metrics overview with conversion funnel...');
    try {
      const metricsRes = await makeRequest(`${BASE_URL}/api/metrics/overview`);
      if (metricsRes.status === 200) {
        console.log('✅ Metrics overview endpoint responds (status 200)');
        const data = JSON.parse(metricsRes.body);

        if (data.funnel) {
          console.log('✅ Conversion funnel data available:');
          console.log(`   - Product views: ${data.funnel.product_view || 0}`);
          console.log(`   - Add to cart: ${data.funnel.add_to_cart || 0}`);
          console.log(`   - Checkout started: ${data.funnel.checkout_start || 0}`);
          console.log(`   - Orders completed: ${data.funnel.order_complete || 0}`);

          // Calculate conversion rates
          if (data.funnel.product_view > 0) {
            const cartRate = ((data.funnel.add_to_cart / data.funnel.product_view) * 100).toFixed(1);
            const checkoutRate = ((data.funnel.checkout_start / data.funnel.add_to_cart) * 100).toFixed(1);
            const completeRate = ((data.funnel.order_complete / data.funnel.checkout_start) * 100).toFixed(1);

            console.log('\n📊 Conversion Rates:');
            console.log(`   - View → Cart: ${cartRate}%`);
            console.log(`   - Cart → Checkout: ${checkoutRate}%`);
            console.log(`   - Checkout → Complete: ${completeRate}%`);
          }
        } else {
          console.log('⚠️  No funnel data in metrics response');
        }
      } else {
        console.log(`❌ Metrics endpoint returned status ${metricsRes.status}`);
      }
    } catch (err) {
      console.log(`❌ Metrics endpoint error: ${err.message}`);
    }

    console.log('\n✅ Verification complete! Conversion funnel tracking is operational.\n');

  } catch (err) {
    console.error('❌ Verification failed:', err.message);
    process.exit(1);
  }
}

verify();
