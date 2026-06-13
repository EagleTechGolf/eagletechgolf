/**
 * Event tracking — writes e-commerce events to the events table.
 * Used by checkout, analytics, and order routes for conversion tracking.
 * Does NOT own: page view tracking, bot detection.
 */
const pool = require('./index');

async function trackEvent(eventType, data = {}) {
  try {
    const { sessionId, userEmail, pagePath, metadata } = data;

    console.log(JSON.stringify({
      event: 'ecommerce_event',
      timestamp: new Date().toISOString(),
      event_type: eventType,
      user_email: userEmail || 'anonymous',
      metadata: metadata || {}
    }));

    await pool.query(
      `INSERT INTO events (event_type, event_data, session_id, user_email, page_path)
       VALUES ($1, $2, $3, $4, $5)`,
      [eventType, JSON.stringify(metadata || {}), sessionId, userEmail, pagePath]
    );
  } catch (err) {
    console.error('[analytics] Event tracking error:', err.message);
  }
}

module.exports = { trackEvent };
