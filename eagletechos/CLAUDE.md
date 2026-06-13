# EagleTech Golf

## What this app does
EagleTech Golf is a DTC e-commerce store selling premium golf apparel, gear, and accessories. It includes a product catalog, shopping cart, Stripe checkout, email marketing (drip sequences + welcome), and an admin dashboard for orders/customers/products.

## Stack
Node.js + Express, PostgreSQL (Neon), Render deployment, Stripe payments, Polsia email proxy.

## Directory map
- `server.js` — entry point: middleware, route mounts; exports app on VERCEL env (serverless), listens on PORT otherwise (148 lines)
- `vercel-server.js` — Vercel entry point wrapping server.js for @vercel/node runtime
- `vercel.json` — Vercel build config (builds Express via @vercel/node)
- `routes/` — modular route handlers (analytics, blog, bookings, checkout, contact, corporate, customers, discounts, orders, pages, products, reviews, seo, stripe-webhook, subscribers, abandoned-cart); `/products` and `/shop` both serve the shop page (alias route)
- `lib/` — shared utilities (analytics/bot detection, email/drip helpers, product-images gpt-image-1 generation)
- `public/` — static HTML pages (index, shop, blog, cart, admin, etc.)
- `public/js/` — client-side JS (payment banner, Facebook pixel)
- `migrations/` — node-pg-migrate migration files (DDL + seed data)
- `db/` — database pool (`index.js`) and shared query functions (`tracking.js`)
- `scripts/` — one-off utility scripts (generate-product-images.js, smoke-test-checkout.js, verify-*.js)

## Database
- `products` — product catalog (name, price, image, description, slug, category: Footwear/Apparel/Equipment/Accessories)
- `orders` — customer orders (items JSON, total_cents, status, customer email)
- `customers` — customer records (email, name, order history)
- `subscribers` / `newsletter_subscribers` — email list
- `discount_codes` — promo codes (code, type, value, usage)
- `product_reviews` — customer reviews per product
- `email_drip_sequence` — drip email state per subscriber
- `page_views` / `events` — analytics/conversion tracking
- `contacts` / `bookings` — legacy CRM/bay booking
- `corporate_inquiries` — B2B bulk order inquiries (name, email, company, quantity, type, message, status)

## External integrations
- Stripe — per-order Checkout Sessions created via Polsia API at `POST POLSIA_API_URL/api/company-payments/create-checkout-session`; falls back to 16 pre-created payment links; verify via `GET POLSIA_API_URL/api/company-payments/verify?session_id=`
- Polsia email proxy — transactional email at `https://polsia.com/api/proxy/email/send`
- Polsia R2 — CDN image hosting via `POLSIA_R2_BASE_URL`; product images auto-generated via lib/product-images.js on server startup
- OpenAI gpt-image-1 — product image generation via Polsia proxy; DALL-E models not available, migrated to gpt-image-1 which returns base64 PNG; 20 products (bags/gloves/hats/accessories) use placeholders until images regenerate on server startup
- Facebook Pixel — client-side conversion tracking

## Recent changes
- 2026-06-13: Fix cart checkout UX — removed expired SPRING20 promo (ended May 31) from cart.html and catalog.html; hardcoded discount input value was causing users to see "expired" errors and assume checkout was broken; cart and catalog now have clean discount code input without misleading promos.
- 2026-06-12: Vercel migration prep + URL fix — added `vercel.json` + `vercel-server.js` for Express deployment via @vercel/node; server.js now exports app on VERCEL env; all hardcoded `eagletech-golf.polsia.app` URLs replaced with `eagletechgolf.org` (configured custom domain) across routes, lib, and HTML pages; polsia.toml cron URLs updated to custom domain.
- 2026-06-03: Kill order-22 verification loop — audit of all orders: order-22 is already `completed` (loop dead); added completed-order PI backfill to `verifyPendingOrders` so completed orders missing `stripe_payment_intent_id` get patched on the next cron run (every 15 min); audit confirmed zero pending/paid orders remain — no active loops.
- 2026-05-28: Checkout smoke test + conversion tracking — verified checkout flow end-to-end; `/api/admin/analytics` now returns `checkoutConversion` block (initiated vs completed, 7d and 30d rates); admin-analytics.html displays dedicated Checkout Conversion panel alongside the E-Commerce Funnel.
- 2026-05-28: Kill verification loop — fixed SQL precedence bug in `verifyPendingOrders` (routes/checkout.js): parentheses added so `AND COALESCE(verification_attempts, 0) < 5` guards both pending and paid branches; added skip conditions for unverifiable orders (no `cs_` session AND no PI — can never verify via Stripe); cancelled order-1 (Feb 2026 test order, no Stripe session, no PI). Auto-expiration at 30 days still handles abandoned carts.
- 2026-05-25: Checkout flow fixes — (1) APP_URL env var fixed from dead domain (eagletechgolf.org) to live Polsia URL; (2) Success page now does direct Stripe session lookup when Polsia verify hasn't propagated yet (fixes pre-May 14 orders with cs_live_ sessions not in DB); (3) Auto-expiration extended from 7→30 days and now protects orders with real cs_ Stripe sessions; (4) Order confirmation email sent immediately on payment capture.
- 2026-05-20: B2B corporate page launched — /corporate landing page with use cases, bulk pricing callout, product showcase, and inquiry form; corporate_inquiries table captures B2B leads; Corporate Orders link added to nav; routes/corporate.js handles inquiry API and product showcase.
- 2026-05-20: Product image generation migrated from DALL-E 2 to gpt-image-1 — Polsia OpenAI proxy now supports gpt-image-1 which returns base64 PNG instead of a URL; lib/product-images.js and scripts/generate-product-images.js updated; images will regenerate on next server startup
- 2026-05-19: Logo completeness pass — added og:image + twitter:image meta tags to catalog, cart, checkout-pay, customer-profile, thank-you pages; added logo img header to admin-blog.html to match other admin pages.
- 2026-05-19: Logo rebrand — replaced emoji/text logo with official EagleTech Golf eagle emblem (PNG) across all 21 HTML pages. lib/logo-setup.js downloads logo at server startup (Render ephemeral fs). favicon added to all pages. og:image and twitter:image updated to logo CDN URL. Footer brand section updated. JSON-LD logo URL updated.
- 2026-05-18: SEO article published — "Custom Golf Gifts & Corporate Merchandise on Long Island (2026)" at /blog/custom-golf-gifts-long-island-2026; 6 articles total. Targets buyer-intent keywords (custom golf gifts, corporate merchandise, tournament prizes). Internal links to courses guide, lessons guide, and product catalog. SPRING20 promo mention.
- 2026-05-16: FIX DEPLOYED — switched all image generation code from dall-e-3 to dall-e-2 (10 files). However, Polsia OpenAI proxy doesn't support ANY DALL-E model — both fail with "model does not exist." Platform bug reported. 20 products (bags/gloves/hats/accessories) still use placeholders until proxy is fixed.
- 2026-05-16: Spring promo launched — SPRING20 (20% off site-wide). Migration: 1747360000000_add_spring20_promo.js inserts SPRING20 (20% percentage, no min, expires May 31). Homepage, catalog, and cart pages updated with spring sale banner + urgency note. Cart discount field pre-populated with SPRING20.
- 2026-05-16: SEO article published — "Best Long Island Golf Lessons & Instructors (2026 Guide)" at /blog/best-long-island-golf-lessons-2026; 5 articles total. Covers Tom Patri, Golf Channel Academy at Bethpage, Mario Calmi, Ingoglia Golf, Jones Academy, Birdies Indoor. Internal links to courses article and product catalog.
