/**
 * Page routes — serves HTML pages with optional server-side SEO injection.
 * Does NOT own: API endpoints, business logic.
 */
const express = require('express');
const path = require('path');
const fs = require('fs');
const pool = require('../db');
const router = express.Router();

// Inline script injected into all customer-facing pages so client-side fetch
// calls can resolve to the real app origin when served via a proxy URL.
// The script tag is inserted immediately after <head> for earliest execution.
// Read at request time (not module load) so env var changes take effect on next deploy.
function injectOrigin(html) {
  const origin = process.env.APP_ORIGIN || '';
  if (!origin) return html;
  const script = `<script>window.APP_ORIGIN=${JSON.stringify(origin)};</script>`;
  return html.replace('<head>', `<head>${script}`);
}

// Serve a static HTML file with APP_ORIGIN injected
function serveWithOrigin(filePath, res, notFoundMsg) {
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: notFoundMsg || 'Page not found' });
  }
  let html = fs.readFileSync(filePath, 'utf8');
  html = injectOrigin(html);
  res.type('html').send(html);
}

// Landing page with analytics beacon injected
router.get('/', (req, res) => {
  const slug = process.env.POLSIA_ANALYTICS_SLUG || '';
  const htmlPath = path.join(__dirname, '..', 'public', 'index.html');

  if (fs.existsSync(htmlPath)) {
    let html = fs.readFileSync(htmlPath, 'utf8');
    html = html.replace('__POLSIA_SLUG__', slug);
    html = injectOrigin(html);
    res.type('html').send(html);
  } else {
    res.json({ message: 'Hello from Polsia Instance!' });
  }
});

// Dashboard page
router.get('/dashboard', (req, res) => {
  const dashboardPath = path.join(__dirname, '..', 'public', 'dashboard.html');
  if (fs.existsSync(dashboardPath)) {
    res.sendFile(dashboardPath);
  } else {
    res.status(404).json({ error: 'Dashboard not found' });
  }
});

// Customers page
router.get('/customers', (req, res) => {
  const customersPath = path.join(__dirname, '..', 'public', 'customers.html');
  if (fs.existsSync(customersPath)) {
    res.sendFile(customersPath);
  } else {
    res.status(404).json({ error: 'Customers page not found' });
  }
});

// Customer profile page
router.get('/customer/:id', (req, res) => {
  const profilePath = path.join(__dirname, '..', 'public', 'customer-profile.html');
  if (fs.existsSync(profilePath)) {
    res.sendFile(profilePath);
  } else {
    res.status(404).json({ error: 'Customer profile page not found' });
  }
});

// Catalog page
router.get('/catalog', (req, res) => {
  const catalogPath = path.join(__dirname, '..', 'public', 'catalog.html');
  if (!fs.existsSync(catalogPath)) {
    return res.status(404).json({ error: 'Catalog page not found' });
  }
  // Inject SEO meta tags server-side (catalog.html has no meta tags in <head>)
  let html = fs.readFileSync(catalogPath, 'utf8');
  const catalogSeo = `
  <title>Golf Apparel, Gear & Accessories | EagleTech Golf Shop</title>
  <meta name="description" content="Shop EagleTech Golf's full catalog of premium golf apparel, GPS accessories, gloves, and performance gear. Free shipping on orders over $75. Top-rated by golfers.">
  <meta name="keywords" content="golf apparel, golf accessories, golf gear, premium golf clothing, golf GPS, golf gloves, golf performance apparel, buy golf equipment online">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="https://eagletechgolf.org/catalog">
  <meta property="og:title" content="Golf Apparel, Gear & Accessories | EagleTech Golf">
  <meta property="og:description" content="Shop premium golf apparel, GPS accessories, gloves, and performance gear. Top-rated by serious golfers.">
  <meta property="og:type" content="website">
  <meta property="og:url" content="https://eagletechgolf.org/catalog">
  <meta property="og:image" content="https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_2448/images/939fa5d9-7560-42c9-b142-9c1c9d888709.png">
  <meta property="og:site_name" content="EagleTech Golf">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="Golf Apparel, Gear & Accessories | EagleTech Golf">
  <meta name="twitter:description" content="Shop premium golf apparel, GPS accessories, gloves, and performance gear.">
  <meta name="twitter:image" content="https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_2448/images/939fa5d9-7560-42c9-b142-9c1c9d888709.png">
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": "EagleTech Golf Product Catalog",
    "description": "Premium golf apparel, GPS accessories, gloves, and performance gear for serious golfers.",
    "url": "https://eagletechgolf.org/catalog",
    "publisher": {
      "@type": "Organization",
      "name": "EagleTech Golf",
      "url": "https://eagletechgolf.org"
    }
  }
  </script>`;
  // Insert after <head> opening tag (SEO tags first, then origin script via injectOrigin)
  html = html.replace('<head>', `<head>${catalogSeo}`);
  html = injectOrigin(html);
  res.type('html').send(html);
});

// Admin Products page
router.get('/admin/products', (req, res) => {
  const adminPath = path.join(__dirname, '..', 'public', 'admin-products.html');
  if (fs.existsSync(adminPath)) {
    res.sendFile(adminPath);
  } else {
    res.status(404).json({ error: 'Admin products page not found' });
  }
});

// Shop page
router.get('/shop', (req, res) => {
  serveWithOrigin(path.join(__dirname, '..', 'public', 'shop.html'), res, 'Shop page not found');
});

// /products alias for /shop (task #1857302 - product page not loading)
router.get('/products', (req, res) => {
  serveWithOrigin(path.join(__dirname, '..', 'public', 'shop.html'), res, 'Shop page not found');
});

// Cart page
router.get('/cart', (req, res) => {
  serveWithOrigin(path.join(__dirname, '..', 'public', 'cart.html'), res, 'Cart page not found');
});

// Product detail page with server-side SEO injection
router.get('/product/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    const detailPath = path.join(__dirname, '..', 'public', 'shop-detail.html');

    if (!fs.existsSync(detailPath)) {
      return res.status(404).send('Product detail page not found');
    }

    // Fetch product by slug
    const result = await pool.query('SELECT * FROM products WHERE slug = $1', [slug]);

    if (result.rows.length === 0) {
      // Graceful handling for discontinued/removed products
      // (e.g. Eagle Pro Driver was removed as unfulfillable hard goods)
      const discontinuedHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Product No Longer Available | EagleTech Golf</title>
  <meta http-equiv="refresh" content="6;url=/catalog">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background: #0a0e27;
      color: #e8e8e8;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 24px;
    }
    .container {
      text-align: center;
      max-width: 480px;
    }
    .icon {
      font-size: 64px;
      margin-bottom: 24px;
      opacity: 0.7;
    }
    h1 {
      font-size: 28px;
      font-weight: 700;
      color: #d4af37;
      margin-bottom: 12px;
      letter-spacing: -0.5px;
    }
    p {
      font-size: 16px;
      color: #a0a8c0;
      line-height: 1.6;
      margin-bottom: 8px;
    }
    .redirect-note {
      font-size: 14px;
      color: #6b7280;
      margin-top: 4px;
      margin-bottom: 32px;
    }
    .btn {
      display: inline-block;
      background: #d4af37;
      color: #0a0e27;
      text-decoration: none;
      padding: 14px 32px;
      border-radius: 8px;
      font-weight: 700;
      font-size: 16px;
      transition: background 0.2s;
    }
    .btn:hover { background: #e8c84a; }
    .logo {
      font-size: 14px;
      color: #4a5568;
      margin-top: 40px;
      letter-spacing: 2px;
      text-transform: uppercase;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="icon">&#x26F3;</div>
    <h1>Product No Longer Available</h1>
    <p>This product has been discontinued and is no longer available in our catalog.</p>
    <p class="redirect-note">Redirecting you to our catalog in 6 seconds&#x2026;</p>
    <a href="/catalog" class="btn">Browse Our Catalog &rarr;</a>
    <div class="logo">EagleTech Golf</div>
  </div>
</body>
</html>`;
      return res.status(410).send(discontinuedHtml);
    }

    const product = result.rows[0];
    const priceUsd = (product.price_cents / 100).toFixed(2);
    const baseUrl = 'https://eagletechgolf.org';
    const productUrl = `${baseUrl}/product/${product.slug}`;

    // Fetch aggregate review data for rich snippets
    const reviewResult = await pool.query(
      `SELECT ROUND(AVG(rating)::numeric, 1) as avg_rating, COUNT(*) as review_count
       FROM product_reviews WHERE product_id = $1 AND approved = true`,
      [product.id]
    );
    const reviewData = reviewResult.rows[0];
    const avgRating = parseFloat(reviewData.avg_rating) || 0;
    const reviewCount = parseInt(reviewData.review_count) || 0;

    // Read HTML template
    let html = fs.readFileSync(detailPath, 'utf8');

    // Prepare SEO content
    const pageTitle = `${product.name} | EagleTech Golf`;
    const shortDesc = (product.description || '').substring(0, 155).replace(/[<>]/g, '');
    const pageDescription = shortDesc ||
      `Buy ${product.name} at EagleTech Golf. Premium golf ${product.category || 'apparel & accessories'} — free shipping on orders over $75.`;
    const ogImage = product.image_url || `${baseUrl}/images/default-product.jpg`;

    // Category-aware keywords
    const catKeywords = product.category
      ? `${product.category} golf, golf ${product.category},`
      : 'golf accessories,';
    const pageKeywords = `${product.name}, EagleTech Golf, ${catKeywords} premium golf apparel, golf gear, buy golf equipment`;

    // Build Product Schema JSON-LD
    const productSchema = {
      "@context": "https://schema.org",
      "@type": "Product",
      "name": product.name,
      "description": pageDescription,
      "url": productUrl,
      "image": ogImage,
      "brand": {
        "@type": "Brand",
        "name": "EagleTech Golf"
      },
      "offers": {
        "@type": "Offer",
        "priceCurrency": "USD",
        "price": priceUsd,
        "availability": product.in_stock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        "url": productUrl,
        "seller": { "@type": "Organization", "name": "EagleTech Golf" }
      }
    };

    if (product.category) {
      productSchema.category = product.category;
    }

    // Add AggregateRating if reviews exist (enables star rich snippets in Google)
    if (reviewCount >= 1 && avgRating > 0) {
      productSchema.aggregateRating = {
        "@type": "AggregateRating",
        "ratingValue": avgRating.toString(),
        "reviewCount": reviewCount.toString(),
        "bestRating": "5",
        "worstRating": "1"
      };
    }

    // Inject SEO tags
    const seoTags = `
    <!-- Primary Meta Tags -->
    <title>${pageTitle}</title>
    <meta name="title" content="${pageTitle}">
    <meta name="description" content="${pageDescription}">
    <meta name="keywords" content="${pageKeywords}">
    <meta name="robots" content="index, follow">
    <link rel="canonical" href="${productUrl}">

    <!-- Open Graph / Facebook -->
    <meta property="og:type" content="product">
    <meta property="og:url" content="${productUrl}">
    <meta property="og:title" content="${pageTitle}">
    <meta property="og:description" content="${pageDescription}">
    <meta property="og:image" content="${ogImage}">
    <meta property="og:site_name" content="EagleTech Golf">
    <meta property="product:price:amount" content="${priceUsd}">
    <meta property="product:price:currency" content="USD">

    <!-- Twitter Card -->
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:site" content="@eagletechgolf">
    <meta name="twitter:url" content="${productUrl}">
    <meta name="twitter:title" content="${pageTitle}">
    <meta name="twitter:description" content="${pageDescription}">
    <meta name="twitter:image" content="${ogImage}">

    <!-- Product Schema JSON-LD -->
    <script type="application/ld+json">
    ${JSON.stringify(productSchema, null, 2)}
    </script>
    <!-- Breadcrumb Schema -->
    <script type="application/ld+json">
    ${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://eagletechgolf.org" },
        { "@type": "ListItem", "position": 2, "name": "Catalog", "item": "https://eagletechgolf.org/catalog" },
        { "@type": "ListItem", "position": 3, "name": product.name, "item": productUrl }
      ]
    }, null, 2)}
    </script>`;

    // Remove existing meta tags (they're client-side placeholders)
    html = html.replace(/<title id="page-title">.*?<\/title>/s, '');
    html = html.replace(/<meta name="description".*?>/g, '');
    html = html.replace(/<link rel="canonical".*?>/g, '');
    html = html.replace(/<meta property="og:.*?>/g, '');
    html = html.replace(/<meta name="twitter:.*?>/g, '');
    html = html.replace(/<script type="application\/ld\+json" id="product-schema">.*?<\/script>/s, '');

    // Inject new SEO tags at the end of <head>, then origin script at the start
    html = html.replace('</head>', `${seoTags}\n</head>`);
    html = injectOrigin(html);

    res.type('html').send(html);
  } catch (error) {
    console.error('Error rendering product page:', error);
    res.status(500).send('Error loading product');
  }
});

// Legacy product detail route (backwards compatibility)
router.get('/shop/:id', (req, res) => {
  serveWithOrigin(path.join(__dirname, '..', 'public', 'shop-detail.html'), res, 'Product detail page not found');
});

// Thank you / success page (multiple routes for Stripe redirect compatibility)
router.get('/thank-you', (req, res) => {
  serveWithOrigin(path.join(__dirname, '..', 'public', 'thank-you.html'), res, 'Thank you page not found');
});

// Success page aliases — Stripe redirects here after checkout
router.get('/success', (req, res) => {
  serveWithOrigin(path.join(__dirname, '..', 'public', 'thank-you.html'), res, 'Success page not found');
});

router.get('/order/success', (req, res) => {
  serveWithOrigin(path.join(__dirname, '..', 'public', 'thank-you.html'), res, 'Success page not found');
});

// Admin orders page
router.get('/admin/orders', (req, res) => {
  const ordersPath = path.join(__dirname, '..', 'public', 'admin-orders.html');
  if (fs.existsSync(ordersPath)) {
    res.sendFile(ordersPath);
  } else {
    res.status(404).json({ error: 'Admin orders page not found' });
  }
});

// Analytics page
router.get('/analytics', (req, res) => {
  const analyticsPath = path.join(__dirname, '..', 'public', 'analytics.html');
  if (fs.existsSync(analyticsPath)) {
    res.sendFile(analyticsPath);
  } else {
    res.status(404).json({ error: 'Analytics page not found' });
  }
});

// Admin metrics page with conversion funnel
router.get('/admin/metrics', (req, res) => {
  const metricsPath = path.join(__dirname, '..', 'public', 'admin-metrics.html');
  if (fs.existsSync(metricsPath)) {
    res.sendFile(metricsPath);
  } else {
    res.status(404).json({ error: 'Metrics page not found' });
  }
});

// Admin analytics dashboard (task #1772354)
router.get('/admin/analytics', (req, res) => {
  const analyticsPath = path.join(__dirname, '..', 'public', 'admin-analytics.html');
  if (fs.existsSync(analyticsPath)) {
    res.sendFile(analyticsPath);
  } else {
    res.status(404).json({ error: 'Analytics page not found' });
  }
});

// Admin subscribers page
router.get('/admin/subscribers', (req, res) => {
  const subscribersPath = path.join(__dirname, '..', 'public', 'admin-subscribers.html');
  if (fs.existsSync(subscribersPath)) {
    res.sendFile(subscribersPath);
  } else {
    res.status(404).json({ error: 'Subscribers page not found' });
  }
});

router.get('/admin/discounts', (req, res) => {
  const discountsPath = path.join(__dirname, '..', 'public', 'admin-discounts.html');
  if (fs.existsSync(discountsPath)) {
    res.sendFile(discountsPath);
  } else {
    res.status(404).json({ error: 'Discounts page not found' });
  }
});

router.get('/admin/drip', (req, res) => {
  const dripPath = path.join(__dirname, '..', 'public', 'admin-drip.html');
  if (fs.existsSync(dripPath)) {
    res.sendFile(dripPath);
  } else {
    res.status(404).json({ error: 'Drip page not found' });
  }
});

router.get('/admin/reviews', (req, res) => {
  const reviewsPath = path.join(__dirname, '..', 'public', 'admin-reviews.html');
  if (fs.existsSync(reviewsPath)) {
    res.sendFile(reviewsPath);
  } else {
    res.status(404).json({ error: 'Reviews page not found' });
  }
});

module.exports = router;
