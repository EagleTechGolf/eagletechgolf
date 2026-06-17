/**
 * Analytics & tracking routes — event tracking, metrics, health checks.
 * Does NOT own: page view middleware (stays in server.js), bot detection (lib/analytics.js).
 */

const express = require('express');
const crypto = require('crypto');
const pool = require('../db');
const { trackEvent } = require('../db/tracking');
const { isBot, trackPageView } = require('../lib/analytics');

const router = express.Router();

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'healthy' });
});

// Public client-side config endpoint
// Returns non-sensitive frontend config values (pixel IDs, feature flags, etc.)
router.get('/api/config/public', (req, res) => {
  res.json({
    fb_pixel_id: process.env.FB_PIXEL_ID || null
  });
});

// Tracking health endpoint — detects silent event tracking failures
router.get('/health/tracking', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        MAX(created_at) AS last_event_at,
        COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours') AS events_24h,
        COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours' AND event_type = 'product_view') AS product_views_24h,
        COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours' AND event_type = 'add_to_cart') AS add_to_cart_24h,
        COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours' AND event_type = 'checkout_start') AS checkout_start_24h,
        COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours' AND event_type = 'order_complete') AS order_complete_24h
      FROM events
    `);

    // Per-event-type last fired timestamps and totals
    const perTypeResult = await pool.query(`
      SELECT event_type, MAX(created_at) AS last_fired_at, COUNT(*) AS total_count
      FROM events
      WHERE event_type IN ('product_view', 'add_to_cart', 'checkout_start', 'order_complete')
      GROUP BY event_type
    `);
    const perType = {};
    for (const r of perTypeResult.rows) {
      perType[r.event_type] = { last_fired_at: r.last_fired_at, total_count: parseInt(r.total_count, 10) };
    }

    const row = result.rows[0];
    const events24h = parseInt(row.events_24h, 10);
    const lastEventAt = row.last_event_at;

    // Also check if page_views are happening (confirms traffic, not just event tracking)
    const pvResult = await pool.query(
      `SELECT COUNT(*) AS pv_24h FROM page_views WHERE created_at > NOW() - INTERVAL '24 hours'`
    );
    const pageViews24h = parseInt(pvResult.rows[0].pv_24h, 10);

    // Status is degraded only if there's traffic (page views) but zero events
    const hastraffic = pageViews24h > 0;
    const status = (!hastraffic || events24h > 0) ? 'ok' : 'degraded';

    res.json({
      status,
      last_event_at: lastEventAt,
      events_24h: events24h,
      page_views_24h: pageViews24h,
      breakdown_24h: {
        product_view: parseInt(row.product_views_24h, 10),
        add_to_cart: parseInt(row.add_to_cart_24h, 10),
        checkout_start: parseInt(row.checkout_start_24h, 10),
        order_complete: parseInt(row.order_complete_24h, 10)
      },
      per_event_type: {
        product_view: perType['product_view'] || { last_fired_at: null, total_count: 0 },
        add_to_cart: perType['add_to_cart'] || { last_fired_at: null, total_count: 0 },
        checkout_start: perType['checkout_start'] || { last_fired_at: null, total_count: 0 },
        order_complete: perType['order_complete'] || { last_fired_at: null, total_count: 0 }
      }
    });
  } catch (err) {
    console.error('[health/tracking] Query error:', err);
    res.status(500).json({ status: 'error', error: 'Failed to query events table' });
  }
});

// Test endpoint — fires one test event of each conversion type to verify the full pipeline
// GET or POST /api/events/test — verifies DB insert works for all event types
router.all('/api/events/test', async (req, res) => {
  try {
    const testEvents = ['add_to_cart', 'checkout_start', 'order_complete'];
    const results = {};

    for (const eventType of testEvents) {
      await trackEvent(eventType, {
        sessionId: 'pipeline-test',
        pagePath: '/api/events/test',
        metadata: { source: 'pipeline_verification', test: true, fired_at: new Date().toISOString() }
      });
      results[eventType] = 'ok';
    }

    res.json({ status: 'ok', message: 'All 3 conversion events fired successfully', results });
  } catch (err) {
    console.error('[events/test] Pipeline test error:', err);
    res.status(500).json({ status: 'error', error: err.message });
  }
});

// ========== ANALYTICS API ==========

// Client-side tracking endpoint
router.post('/api/track', async (req, res) => {
  try {
    const { event, path: trackPath, metadata, email } = req.body;

    if (!event) {
      return res.status(400).json({ error: 'Event type required' });
    }

    const validEvents = [
      'click', 'scroll_depth', 'time_on_page', 'form_interaction',
      'add_to_cart', 'checkout_start', 'order_complete', 'product_view'
    ];
    if (!validEvents.includes(event)) {
      return res.status(400).json({ error: 'Invalid event type' });
    }

    const userAgent = req.headers['user-agent'] || '';
    if (isBot(userAgent)) {
      return res.json({ success: true, filtered: 'bot' });
    }

    // Generate session ID from IP + user agent
    const ip = req.ip || req.connection.remoteAddress || '';
    const sessionId = crypto.createHash('md5').update(ip + userAgent).digest('hex');

    // Persist ALL events to the database (not just log them)
    await trackEvent(event, {
      sessionId,
      userEmail: email || null,
      pagePath: trackPath || req.path,
      metadata: metadata || {}
    });

    res.json({ success: true });
  } catch (err) {
    console.error('[analytics] Track error:', err);
    res.status(500).json({ error: 'Failed to track event' });
  }
});

// Metrics overview endpoint (task #44505)
router.get('/api/metrics/overview', async (req, res) => {
  try {
    const { days = 7 } = req.query;
    const daysAgo = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const hours24Ago = new Date(Date.now() - 24 * 60 * 60 * 1000);

    // Page views (24h and 7d)
    const pageViews24h = await pool.query(
      `SELECT COUNT(*) as count FROM page_views WHERE created_at > $1`,
      [hours24Ago]
    );
    const pageViews7d = await pool.query(
      `SELECT COUNT(*) as count FROM page_views WHERE created_at > $1`,
      [new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)]
    );

    // Unique visitors
    const uniqueVisitors = await pool.query(
      `SELECT COUNT(DISTINCT session_id) as count FROM page_views WHERE created_at > $1 AND session_id IS NOT NULL`,
      [daysAgo]
    );

    // Top pages
    const topPages = await pool.query(
      `SELECT path, COUNT(*) as views
       FROM page_views
       WHERE created_at > $1
       GROUP BY path
       ORDER BY views DESC
       LIMIT 10`,
      [daysAgo]
    );

    // Funnel counts
    const productViews = await pool.query(
      `SELECT COUNT(*) as count FROM events WHERE event_type = 'product_view' AND created_at > $1`,
      [daysAgo]
    );
    const addToCart = await pool.query(
      `SELECT COUNT(*) as count FROM events WHERE event_type = 'add_to_cart' AND created_at > $1`,
      [daysAgo]
    );
    const checkoutStart = await pool.query(
      `SELECT COUNT(*) as count FROM events WHERE event_type = 'checkout_start' AND created_at > $1`,
      [daysAgo]
    );
    const orderComplete = await pool.query(
      `SELECT COUNT(*) as count FROM events WHERE event_type = 'order_complete' AND created_at > $1`,
      [daysAgo]
    );

    res.json({
      pageViews: {
        '24h': parseInt(pageViews24h.rows[0].count),
        '7d': parseInt(pageViews7d.rows[0].count)
      },
      uniqueVisitors: parseInt(uniqueVisitors.rows[0].count),
      topPages: topPages.rows,
      funnel: {
        product_view: parseInt(productViews.rows[0].count),
        add_to_cart: parseInt(addToCart.rows[0].count),
        checkout_start: parseInt(checkoutStart.rows[0].count),
        order_complete: parseInt(orderComplete.rows[0].count)
      }
    });
  } catch (err) {
    console.error('[metrics] Overview error:', err);
    res.status(500).json({ error: 'Failed to fetch metrics' });
  }
});

// Analytics summary for admin dashboard
router.get('/api/analytics/summary', async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const daysAgo = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    // Total page views
    const pageViewsResult = await pool.query(
      `SELECT COUNT(*) as count FROM page_views WHERE created_at > $1`,
      [daysAgo]
    );

    // Unique visitors
    const uniqueVisitorsResult = await pool.query(
      `SELECT COUNT(DISTINCT session_id) as count FROM page_views WHERE created_at > $1 AND session_id IS NOT NULL`,
      [daysAgo]
    );

    // Top pages
    const topPagesResult = await pool.query(
      `SELECT path, COUNT(*) as views
       FROM page_views
       WHERE created_at > $1
       GROUP BY path
       ORDER BY views DESC
       LIMIT 10`,
      [daysAgo]
    );

    // Top referrers (excluding empty)
    const topReferrersResult = await pool.query(
      `SELECT referrer, COUNT(*) as count
       FROM page_views
       WHERE created_at > $1 AND referrer != '' AND referrer IS NOT NULL
       GROUP BY referrer
       ORDER BY count DESC
       LIMIT 10`,
      [daysAgo]
    );

    // Page views by day (last 30 days)
    const dailyViewsResult = await pool.query(
      `SELECT DATE(created_at) as date, COUNT(*) as views
       FROM page_views
       WHERE created_at > $1
       GROUP BY DATE(created_at)
       ORDER BY date ASC`,
      [daysAgo]
    );

    res.json({
      period: `Last ${days} days`,
      overview: {
        pageViews: parseInt(pageViewsResult.rows[0].count),
        uniqueVisitors: parseInt(uniqueVisitorsResult.rows[0].count)
      },
      topPages: topPagesResult.rows,
      topReferrers: topReferrersResult.rows,
      dailyViews: dailyViewsResult.rows
    });
  } catch (err) {
    console.error('[analytics] Summary error:', err);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

// ========== ADMIN ANALYTICS ==========

// Main admin analytics dashboard endpoint (task #1772354)
router.get('/api/admin/analytics', async (req, res) => {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const now = new Date();

    // Total visits - 7d and 30d
    const [visits7dResult, visits30dResult] = await Promise.all([
      pool.query(`SELECT COUNT(*) as count FROM page_views WHERE created_at > $1`, [sevenDaysAgo]),
      pool.query(`SELECT COUNT(*) as count FROM page_views WHERE created_at > $1`, [thirtyDaysAgo])
    ]);

    // Unique visitors - 7d and 30d
    const [visitors7dResult, visitors30dResult] = await Promise.all([
      pool.query(`SELECT COUNT(DISTINCT session_id) as count FROM page_views WHERE created_at > $1 AND session_id IS NOT NULL`, [sevenDaysAgo]),
      pool.query(`SELECT COUNT(DISTINCT session_id) as count FROM page_views WHERE created_at > $1 AND session_id IS NOT NULL`, [thirtyDaysAgo])
    ]);

    // Top viewed products (extract from page_views where path like '/product/%')
    const topProductsResult = await pool.query(`
      SELECT
        p.id,
        p.name,
        p.price,
        p.image,
        COUNT(pv.id) as view_count
      FROM page_views pv
      LEFT JOIN products p ON pv.path = '/product/' || p.slug
      WHERE pv.created_at > $1
        AND pv.path LIKE '/product/%'
        AND p.id IS NOT NULL
      GROUP BY p.id, p.name, p.price, p.image
      ORDER BY view_count DESC
      LIMIT 10
    `, [sevenDaysAgo]);

    // Cart conversion rate (add_to_cart → order_complete sessions)
    const [cartEventsResult, orderEventsResult] = await Promise.all([
      pool.query(`SELECT COUNT(DISTINCT session_id) as count FROM events WHERE event_type = 'add_to_cart' AND created_at > $1`, [sevenDaysAgo]),
      pool.query(`SELECT COUNT(DISTINCT session_id) as count FROM events WHERE event_type = 'order_complete' AND created_at > $1`, [sevenDaysAgo])
    ]);

    // Checkout conversion: initiated (checkout_start) vs completed (order_complete) vs DB completed orders
    // Also pull 30d for period-over-period comparison
    const [initiated7dResult, completed7dResult, initiated30dResult, completed30dResult] = await Promise.all([
      pool.query(`SELECT COUNT(DISTINCT session_id) as count FROM events WHERE event_type = 'checkout_start' AND created_at > $1`, [sevenDaysAgo]),
      pool.query(`SELECT COUNT(DISTINCT session_id) as count FROM events WHERE event_type = 'order_complete' AND created_at > $1`, [sevenDaysAgo]),
      pool.query(`SELECT COUNT(DISTINCT session_id) as count FROM events WHERE event_type = 'checkout_start' AND created_at > $1`, [thirtyDaysAgo]),
      pool.query(`SELECT COUNT(DISTINCT session_id) as count FROM events WHERE event_type = 'order_complete' AND created_at > $1`, [thirtyDaysAgo])
    ]);

    // Orders in DB state for comparison
    const [dbInitiated7dResult, dbCompleted7dResult, dbCompleted30dResult] = await Promise.all([
      pool.query(`SELECT COUNT(*) as count FROM orders WHERE created_at > $1`, [sevenDaysAgo]),
      pool.query(`SELECT COUNT(*) as count FROM orders WHERE status IN ('paid','completed','fulfilled') AND created_at > $1`, [sevenDaysAgo]),
      pool.query(`SELECT COUNT(*) as count FROM orders WHERE status IN ('paid','completed','fulfilled') AND created_at > $1`, [thirtyDaysAgo])
    ]);

    // Revenue totals (paid + fulfilled orders) - 7d and 30d
    const [revenue7dResult, revenue30dResult] = await Promise.all([
      pool.query(`SELECT COALESCE(SUM(total_cents), 0) as total FROM orders WHERE status IN ('paid', 'fulfilled') AND created_at > $1`, [sevenDaysAgo]),
      pool.query(`SELECT COALESCE(SUM(total_cents), 0) as total FROM orders WHERE status IN ('paid', 'fulfilled') AND created_at > $1`, [thirtyDaysAgo])
    ]);

    // Recent events breakdown (last 7 days)
    const eventBreakdown = await pool.query(`
      SELECT
        event_type,
        COUNT(*) as count
      FROM events
      WHERE created_at > $1
      GROUP BY event_type
      ORDER BY count DESC
    `, [sevenDaysAgo]);

    // Top pages (last 7 days)
    const topPagesResult = await pool.query(`
      SELECT path, COUNT(*) as views
      FROM page_views
      WHERE created_at > $1
      GROUP BY path
      ORDER BY views DESC
      LIMIT 10
    `, [sevenDaysAgo]);

    // Traffic sources (referrers)
    const topReferrersResult = await pool.query(`
      SELECT referrer, COUNT(*) as count
      FROM page_views
      WHERE created_at > $1 AND referrer != '' AND referrer IS NOT NULL
      GROUP BY referrer
      ORDER BY count DESC
      LIMIT 10
    `, [sevenDaysAgo]);

    const cartSessions = parseInt(cartEventsResult.rows[0].count, 10);
    const orderSessions = parseInt(orderEventsResult.rows[0].count, 10);
    const cartConversionRate = cartSessions > 0
      ? ((orderSessions / cartSessions) * 100).toFixed(1)
      : '0.0';

    // Checkout conversion: initiated vs completed
    const initiated7d = parseInt(initiated7dResult.rows[0].count, 10);
    const completed7d = parseInt(completed7dResult.rows[0].count, 10);
    const initiated30d = parseInt(initiated30dResult.rows[0].count, 10);
    const completed30d = parseInt(completed30dResult.rows[0].count, 10);
    const dbInitiated7d = parseInt(dbInitiated7dResult.rows[0].count, 10);
    const dbCompleted7d = parseInt(dbCompleted7dResult.rows[0].count, 10);
    const dbCompleted30d = parseInt(dbCompleted30dResult.rows[0].count, 10);

    const conversion7d = initiated7d > 0 ? ((completed7d / initiated7d) * 100).toFixed(1) : '0.0';
    const conversion30d = initiated30d > 0 ? ((completed30d / initiated30d) * 100).toFixed(1) : '0.0';

    res.json({
      visits: {
        '7d': parseInt(visits7dResult.rows[0].count, 10),
        '30d': parseInt(visits30dResult.rows[0].count, 10)
      },
      uniqueVisitors: {
        '7d': parseInt(visitors7dResult.rows[0].count, 10),
        '30d': parseInt(visitors30dResult.rows[0].count, 10)
      },
      topProducts: topProductsResult.rows.map(r => ({
        id: r.id,
        name: r.name,
        price: r.price ? (r.price / 100).toFixed(2) : '0.00',
        image: r.image,
        viewCount: parseInt(r.view_count, 10)
      })),
      cartConversion: {
        cartAdds: cartSessions,
        orders: orderSessions,
        rate: cartConversionRate + '%'
      },
      checkoutConversion: {
        initiated_7d: initiated7d,
        completed_7d: completed7d,
        rate_7d: conversion7d + '%',
        initiated_30d: initiated30d,
        completed_30d: completed30d,
        rate_30d: conversion30d + '%',
        // DB state as cross-reference
        db_orders_7d: dbInitiated7d,
        db_completed_7d: dbCompleted7d,
        db_completed_30d: dbCompleted30d
      },
      revenue: {
        '7d': (parseInt(revenue7dResult.rows[0].total, 10) / 100).toFixed(2),
        '30d': (parseInt(revenue30dResult.rows[0].total, 10) / 100).toFixed(2)
      },
      eventBreakdown: eventBreakdown.rows,
      topPages: topPagesResult.rows,
      topReferrers: topReferrersResult.rows,
      period: {
        '7d': sevenDaysAgo.toISOString(),
        '30d': thirtyDaysAgo.toISOString()
      }
    });
  } catch (err) {
    console.error('[admin/analytics] Error:', err);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

module.exports = router;
