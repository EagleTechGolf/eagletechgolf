/**
 * Analytics utilities — bot detection and page view tracking.
 * Does NOT own: event tracking (see db/tracking.js), route handlers.
 */
const crypto = require('crypto');
const pool = require('../db');

const BOT_PATTERNS = [
  /bot/i, /crawler/i, /spider/i, /crawling/i,
  /facebookexternalhit/i, /twitterbot/i, /whatsapp/i,
  /linkedinbot/i, /slackbot/i, /googlebot/i,
  /bingbot/i, /yandex/i, /baiduspider/i,
  /duckduckbot/i, /gptbot/i, /claudebot/i,
  /anthropic-ai/i, /openai/i, /screenshot/i,
  /preview/i, /curl/i, /wget/i, /python-requests/i,
  /axios/i, /postman/i, /insomnia/i,
  /lighthouse/i, /pagespeed/i, /gtmetrix/i,
  /pingdom/i, /uptimerobot/i, /headless/i,
  /phantom/i, /selenium/i, /webdriver/i
];

function isBot(userAgent) {
  if (!userAgent || userAgent.trim() === '') return true;
  return BOT_PATTERNS.some(pattern => pattern.test(userAgent));
}

async function trackPageView(path, req) {
  try {
    const userAgent = req.headers['user-agent'] || '';
    const referrer = req.headers['referer'] || req.headers['referrer'] || '';
    const ip = req.ip || req.connection.remoteAddress || '';
    const ipHash = crypto.createHash('sha256').update(ip).digest('hex');
    const sessionId = crypto.createHash('md5').update(ip + userAgent).digest('hex');

    console.log(JSON.stringify({
      event: 'page_view',
      timestamp: new Date().toISOString(),
      path,
      referrer: referrer || 'direct'
    }));

    await pool.query(
      `INSERT INTO page_views (path, referrer, user_agent, ip_hash, session_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [path, referrer, userAgent, ipHash, sessionId]
    );
  } catch (err) {
    console.error('[analytics] Tracking error:', err.message);
  }
}

module.exports = { isBot, trackPageView, BOT_PATTERNS };
