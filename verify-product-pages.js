#!/usr/bin/env node

/**
 * Verification: Product Pages Bug Fix
 * Tests that products can be viewed from catalog and shop pages
 */

const BASE_URL = 'https://eagletechos.polsia.app';

async function testProductPages() {
  console.log('🧪 Testing Product Pages Fix...\n');

  let passed = 0;
  let failed = 0;

  // Test 1: Fetch products from API
  console.log('Test 1: Fetch products from API');
  try {
    const productsRes = await fetch(`${BASE_URL}/api/products`);
    if (!productsRes.ok) throw new Error(`API returned ${productsRes.status}`);
    const products = await productsRes.json();

    if (products.length === 0) throw new Error('No products found');
    console.log(`✅ Found ${products.length} products in API`);
    passed++;

    // Test 2: Verify each product has required fields
    console.log('\nTest 2: Verify product data structure');
    const firstProduct = products[0];
    if (!firstProduct.id || !firstProduct.slug || !firstProduct.name) {
      throw new Error('Product missing required fields (id, slug, name)');
    }
    console.log(`✅ Product has id=${firstProduct.id}, slug="${firstProduct.slug}", name="${firstProduct.name}"`);
    passed++;

    // Test 3: Test /product/:slug route (primary route)
    console.log('\nTest 3: Test primary product route (/product/:slug)');
    const testSlug = firstProduct.slug;
    const productPageRes = await fetch(`${BASE_URL}/product/${testSlug}`);
    if (!productPageRes.ok) {
      throw new Error(`Product page returned ${productPageRes.status} for /product/${testSlug}`);
    }
    const html = await productPageRes.text();
    if (!html.includes(firstProduct.name) || !html.includes('EagleTech Golf')) {
      throw new Error('Product page HTML does not contain product name or site branding');
    }
    console.log(`✅ /product/${testSlug} returns 200 OK with product content`);
    passed++;

    // Test 4: Test API endpoint with slug
    console.log('\nTest 4: Test API endpoint with slug');
    const apiRes = await fetch(`${BASE_URL}/api/products/${testSlug}`);
    if (!apiRes.ok) {
      throw new Error(`API returned ${apiRes.status} for slug ${testSlug}`);
    }
    const apiProduct = await apiRes.json();
    if (apiProduct.slug !== testSlug) {
      throw new Error(`API returned wrong product: ${apiProduct.slug} !== ${testSlug}`);
    }
    console.log(`✅ API /api/products/${testSlug} returns correct product`);
    passed++;

    // Test 5: Verify shop page uses correct URL pattern
    console.log('\nTest 5: Verify shop page template uses /product/:slug');
    const shopRes = await fetch(`${BASE_URL}/shop`);
    const shopHtml = await shopRes.text();

    if (shopHtml.includes('href="/shop/${product.id}"')) {
      throw new Error('❌ Shop page still uses OLD pattern: /shop/${product.id}');
    }

    if (!shopHtml.includes('href="/product/${product.slug}"')) {
      throw new Error('❌ Shop page missing NEW pattern: /product/${product.slug}');
    }

    console.log('✅ Shop page template uses correct URL pattern: /product/${product.slug}');
    passed++;

    // Test 6: Verify catalog page uses correct URL pattern
    console.log('\nTest 6: Verify catalog page template uses /product/:slug');
    const catalogRes = await fetch(`${BASE_URL}/catalog`);
    const catalogHtml = await catalogRes.text();

    if (!catalogHtml.includes('/product/')) {
      throw new Error('Catalog page missing /product/ references');
    }

    console.log('✅ Catalog page template uses /product/ URLs');
    passed++;

    // Test 7: Test multiple product slugs
    console.log('\nTest 7: Test multiple product pages');
    const testProducts = products.slice(0, 3);
    for (const product of testProducts) {
      const res = await fetch(`${BASE_URL}/product/${product.slug}`);
      if (!res.ok) {
        throw new Error(`Product page failed for ${product.slug}: ${res.status}`);
      }
    }
    console.log(`✅ Tested ${testProducts.length} product pages - all return 200 OK`);
    passed++;

  } catch (error) {
    console.error(`❌ ${error.message}`);
    failed++;
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log(`📊 Results: ${passed} passed, ${failed} failed`);

  if (failed === 0) {
    console.log('✅ All tests passed! Product pages are working correctly.');
    process.exit(0);
  } else {
    console.log('❌ Some tests failed. Review the output above.');
    process.exit(1);
  }
}

testProductPages().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
