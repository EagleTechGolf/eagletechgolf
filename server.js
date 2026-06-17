/**
 * Express app entry point — wiring only.
 * Middleware, route mounts, background jobs, app.listen.
 * All route handlers live in routes/<name>.js.
 * All shared utilities live in lib/<name>.js or db/<name>.js.
 * Last deploy trigger: 2026-05-16T13:52Z
 */
const express = require('express');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

// ========== MIDDLEWARE ==========

// Stripe webhook MUST be before express.json() (requires raw body)
const stripeWebhookRoutes = require('./routes/stripe-webhook');
app.use(stripeWebhookRoutes);

// Dynamic config: exposes APP_ORIGIN to client-side JS so forms POST to the
// correct origin even when the site is accessed via a proxy URL.
app.get('/js/app-config.js', (req, res) => {
  const origin = process.env.APP_ORIGIN || '';
  res.type('application/javascript');
  res.send(`window.APP_ORIGIN = ${JSON.stringify(origin)};`);
});

// Parse JSON bodies
app.use(express.json());

// Render health check endpoint — returns 200 immediately, no DB calls.
// Render uses this for health signal. Must be before express.json() for raw body routes.
// Skip in page-view tracker via trust proxy to avoid unnecessary writes.
app.get('/health', (req, res) => {
  res.status(200).send('OK');
});

// Trust proxy for accurate IP behind Render load balancer
app.set('trust proxy', true);

// Checkout routes (Stripe sessions, payment verification)
const checkoutRoutes = require('./routes/checkout');
app.use(checkoutRoutes);

// Health, tracking, and analytics API
const analyticsRoutes = require('./routes/analytics');
app.use(analyticsRoutes);

// Page view tracking middleware (MUST be before express.static)
const { isBot, trackPageView } = require('./lib/analytics');
app.use((req, res, next) => {
  const isPageView = req.method === 'GET' &&
    !req.path.startsWith('/api') &&
    !req.path.startsWith('/images') &&
    !req.path.startsWith('/css') &&
    !req.path.startsWith('/js') &&
    !req.path.startsWith('/health') &&
    !req.path.match(/\.(png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|css|js|json)$/i);

  if (isPageView) {
    const userAgent = req.headers['user-agent'] || '';
    if (!isBot(userAgent)) {
      trackPageView(req.path, req).catch(err =>
        console.error('[analytics] Page view tracking failed:', err.message)
      );
    }
  }
  next();
});

// ========== ROUTE MOUNTS ==========

// SEO (sitemap, robots.txt)
app.use(require('./routes/seo'));

// Blog (articles API + page rendering)
app.use(require('./routes/blog'));

// Bookings (bay booking CRUD + revenue)
app.use(require('./routes/bookings'));

// Contact form
app.use(require('./routes/contact'));

// Corporate B2B inquiries
app.use(require('./routes/corporate'));

// Subscribers & newsletter (email capture, drip, unsubscribe)
app.use(require('./routes/subscribers'));

// Customers (CRUD, search, stats)
app.use(require('./routes/customers'));

// Products (catalog, featured, admin CRUD)
app.use(require('./routes/products'));

// Reviews (product reviews, testimonials, admin moderation)
app.use(require('./routes/reviews'));

// Orders (order CRUD, admin management)
app.use(require('./routes/orders'));

// Discount codes (validation, admin CRUD)
app.use(require('./routes/discounts'));

// Page routes BEFORE express.static so server-side injection (APP_ORIGIN) runs
// before the static file handler can short-circuit it for HTML pages.
app.use(require('./routes/pages'));

// Abandoned cart recovery emails
app.use(require('./routes/abandoned-cart'));

// Serve static files from public folder (CSS, JS, images — non-HTML assets)
app.use(express.static(path.join(__dirname, 'public')));

// ========== BACKGROUND JOBS ==========

// Payment verification handled by polsia.toml [[crons]] via HTTP endpoint.
const { verifyPendingOrders } = require('./routes/checkout');
// NOTE: In-process setInterval removed — polsia.toml cron calls /api/cron/verify-payments
// which runs verifyPendingOrders() via HTTP. Dual-running caused SQL errors on some
// deployments due to pool connection timing during startup. HTTP approach is cleaner.

// Download site logo to public/images/logo.png (ephemeral Render fs — runs each deploy).
const { ensureLogo } = require('./lib/logo-setup');
ensureLogo().catch(err => console.error('[logo-setup] Startup error:', err.message));

// Generate missing product images on startup (DALL-E 2 → R2). Non-blocking, idempotent.
// Runs 90s after start to let DB settle post-deploy. Safe to run on every deploy.
const { generateMissingProductImages } = require('./lib/product-images');
setTimeout(() => {
  generateMissingProductImages().catch(err =>
    console.error('[product-images] Image generation failed:', err.message)
  );
}, 90000);

// ========== START ==========

// Vercel serverless: export app, don't start HTTP server.
// Render/Node: bind to port as normal.
if (process.env.VERCEL) {
  module.exports = app;
} else {
  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
    setTimeout(verifyPendingOrders, 60000);
  });
}
