/**
 * One-time script: Update all HTML files with new logo image tag,
 * og:image meta tags, and favicon links.
 * Run: node update-logo.js
 * Delete after use.
 */
const fs = require('fs');

const LOGO_CDN = 'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_2448/images/939fa5d9-7560-42c9-b142-9c1c9d888709.png';
const FAVICON_TAGS = '    <link rel="icon" type="image/png" href="/images/logo.png">\n    <link rel="apple-touch-icon" href="/images/logo.png">';
const IMG_TAG = '<img src="/images/logo.png" alt="EagleTech Golf" style="height:44px;width:auto;display:block;">';
const IMG_TAG_ADMIN = '<img src="/images/logo.png" alt="EagleTech Golf" style="height:40px;width:auto;display:block;">';

const files = [
  'shop.html',
  'catalog.html',
  'cart.html',
  'shop-detail.html',
  'thank-you.html',
  'blog.html',
  'blog-post.html',
  'analytics.html',
  'admin-metrics.html',
  'admin-orders.html',
  'admin-reviews.html',
  'admin-subscribers.html',
  'admin-discounts.html',
  'admin-drip.html',
  'admin-products.html',
  'dashboard.html',
  'customer-profile.html',
  'customers.html',
  'checkout-pay.html',
];

for (const fname of files) {
  const fpath = 'public/' + fname;
  if (!fs.existsSync(fpath)) {
    console.log('SKIP (not found):', fname);
    continue;
  }
  let content = fs.readFileSync(fpath, 'utf8');
  const original = content;

  // --- Replace logo text/emoji with image tag ---

  // Pattern: <a href="/" class="logo">🦅 EagleTech Golf</a>
  content = content.replace(
    /<a href="\/" class="logo">🦅 EagleTech Golf<\/a>/g,
    '<a href="/" class="logo">' + IMG_TAG + '</a>'
  );

  // Pattern: <a href="/" class="logo">⛳ EagleTech Golf</a>
  content = content.replace(
    /<a href="\/" class="logo">⛳ EagleTech Golf<\/a>/g,
    '<a href="/" class="logo">' + IMG_TAG + '</a>'
  );

  // Pattern: blog/analytics: <a href="/" class="logo">\n  <span>🦅</span> EagleTech Golf\n</a>
  content = content.replace(
    /<a href="\/" class="logo">\s*\n\s*<span>🦅<\/span> EagleTech Golf\s*\n\s*<\/a>/g,
    '<a href="/" class="logo">' + IMG_TAG + '</a>'
  );

  // Pattern: dashboard logo-icon div
  // <a href="/" class="logo">
  //   <div class="logo-icon">🦅</div>
  //   <span>EagleTech Golf</span>
  // </a>
  content = content.replace(
    /<a href="\/" class="logo">\s*\n\s*<div class="logo-icon">🦅<\/div>\s*\n\s*<span>EagleTech Golf<\/span>\s*\n\s*<\/a>/g,
    '<a href="/" class="logo">' + IMG_TAG + '</a>'
  );

  // Pattern: customer-profile / customers logo-icon
  // <a href="/" class="logo">
  //   <div class="logo-icon">⛳</div>
  //   EagleTech Golf
  // </a>
  content = content.replace(
    /<a href="\/" class="logo">\s*\n\s*<div class="logo-icon">⛳<\/div>\s*\n\s*EagleTech Golf\s*\n\s*<\/a>/g,
    '<a href="/" class="logo">' + IMG_TAG + '</a>'
  );

  // Admin pages (div.logo with text) — no link
  content = content.replace(
    /<div class="logo">🦅 EagleTech Golf Admin - Orders<\/div>/g,
    '<div class="logo">' + IMG_TAG_ADMIN + '<span style="color:#d4af37;font-size:0.8rem;margin-left:8px;">Admin</span></div>'
  );
  content = content.replace(
    /<div class="logo">🦅 EagleTech Golf Admin<\/div>/g,
    '<div class="logo">' + IMG_TAG_ADMIN + '<span style="color:#d4af37;font-size:0.8rem;margin-left:8px;">Admin</span></div>'
  );
  content = content.replace(
    /<div class="logo">⛳ EagleTech Golf Admin<\/div>/g,
    '<div class="logo">' + IMG_TAG_ADMIN + '<span style="color:#d4af37;font-size:0.8rem;margin-left:8px;">Admin</span></div>'
  );
  content = content.replace(
    /<div class="logo">🏌️ EagleTech Golf Admin - Discount Codes<\/div>/g,
    '<div class="logo">' + IMG_TAG_ADMIN + '<span style="color:#d4af37;font-size:0.8rem;margin-left:8px;">Admin</span></div>'
  );

  // admin-products: <span class="logo">🦅 Products Admin</span>
  content = content.replace(
    /<span class="logo">🦅 Products Admin<\/span>/g,
    '<span class="logo">' + IMG_TAG_ADMIN + '<span style="color:#d4af37;font-size:0.8rem;margin-left:8px;">Admin</span></span>'
  );

  // checkout-pay: <div class="logo">EAGLETECH GOLF</div>
  content = content.replace(
    /<div class="logo">EAGLETECH GOLF<\/div>/g,
    '<div class="logo">' + IMG_TAG + '</div>'
  );

  // analytics / admin-metrics: <a href="/" class="logo">⛳ EagleTech Golf</a>
  content = content.replace(
    /<a href="\/" class="logo">⛳ EagleTech Golf<\/a>/g,
    '<a href="/" class="logo">' + IMG_TAG + '</a>'
  );

  // --- Update .logo CSS to support img ---
  // Replace font-size/font-weight logo CSS with img-friendly version
  content = content.replace(
    /\.logo \{\s*\n\s*font-size:[^}]+\}/g,
    '.logo {\n      display: flex;\n      align-items: center;\n      gap: 8px;\n      text-decoration: none;\n    }'
  );
  content = content.replace(
    /\.logo \{\s*\n\s*font-size:[^}]+font-weight:[^}]+\}/g,
    '.logo {\n      display: flex;\n      align-items: center;\n      gap: 8px;\n      text-decoration: none;\n    }'
  );
  // Remove .logo-icon styles (no longer needed but harmless to leave)

  // --- og:image + twitter:image ---
  content = content.replace(
    /content="https:\/\/eagletechgolf\.org\/images\/og-image\.jpg"/g,
    'content="' + LOGO_CDN + '"'
  );
  content = content.replace(
    /content="https:\/\/eagletechgolf\.org\/favicon\.ico"/g,
    'content="' + LOGO_CDN + '"'
  );
  content = content.replace(
    /content="https:\/\/eagletechgolf\.org\/images\/shop-og-image\.jpg"/g,
    'content="' + LOGO_CDN + '"'
  );
  content = content.replace(
    /content="https:\/\/eagletechgolf\.org\/images\/product-og-image\.jpg" id="og-image"/g,
    'content="' + LOGO_CDN + '" id="og-image"'
  );
  // For product pages where og-image is set dynamically but has a default
  content = content.replace(
    /content="https:\/\/eagletechgolf\.org\/images\/product-og-image\.jpg"/g,
    'content="' + LOGO_CDN + '"'
  );

  // --- JSON-LD logo in blog-post ---
  content = content.replace(
    /"url": "https:\/\/eagletechgolf\.org\/images\/logo\.png"/g,
    '"url": "' + LOGO_CDN + '"'
  );

  // --- Add favicon if missing ---
  if (!content.includes('rel="icon"')) {
    // Find <title>...</title> and insert favicon after it
    content = content.replace(
      /(<\/title>)/,
      '$1\n' + FAVICON_TAGS
    );
  }

  if (content !== original) {
    fs.writeFileSync(fpath, content, 'utf8');
    console.log('UPDATED:', fname);
  } else {
    console.log('NO CHANGE:', fname);
  }
}

console.log('Done.');
