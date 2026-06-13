/**
 * Subscriber & newsletter routes — email capture, drip emails, unsubscribe.
 * Does NOT own: email sending logic (lib/email.js).
 */

const express = require('express');
const pool = require('../db');
const { sendWelcomeEmail, scheduleDripEmails, verifyUnsubscribeToken, processPendingDripEmails } = require('../lib/email');

const router = express.Router();

// Subscribe with discount incentive
router.post('/api/subscribers', async (req, res) => {
  try {
    const { email, name, source = 'landing_page' } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check if already subscribed
    const existingSubscriber = await pool.query(
      'SELECT id FROM subscribers WHERE LOWER(email) = LOWER($1)',
      [normalizedEmail]
    );

    if (existingSubscriber.rows.length > 0) {
      return res.status(200).json({
        success: true,
        message: 'You\'re already on the list!',
        alreadySubscribed: true
      });
    }

    // Create new subscriber
    const result = await pool.query(
      `INSERT INTO subscribers (email, name, source)
       VALUES ($1, $2, $3)
       RETURNING id, subscribed_at`,
      [normalizedEmail, name || null, source]
    );

    const subscriberId = result.rows[0].id;

    // Send welcome email asynchronously with WELCOME10 code (don't block response)
    sendWelcomeEmail(normalizedEmail, 'WELCOME10', subscriberId, source).catch(err => {
      console.error('[EMAIL] Welcome email failed but subscriber was saved:', err);
    });

    // Schedule follow-up drip emails (3 emails over 14 days)
    scheduleDripEmails(subscriberId, normalizedEmail).catch(err => {
      console.error('[DRIP] Failed to schedule drip emails but subscriber was saved:', err);
    });

    res.status(201).json({
      success: true,
      message: 'Success! Check your email for your 10% discount code.',
      id: subscriberId
    });
  } catch (err) {
    console.error('Error creating subscriber:', err);
    res.status(500).json({ error: 'Failed to subscribe. Please try again.' });
  }
});

// Get all subscribers (admin)
router.get('/api/subscribers', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, email, name, source, subscribed_at
       FROM subscribers
       ORDER BY subscribed_at DESC
       LIMIT 1000`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching subscribers:', err);
    res.status(500).json({ error: 'Failed to fetch subscribers' });
  }
});

// Get subscriber stats (admin)
router.get('/api/subscribers/stats', async (req, res) => {
  try {
    // Total subscribers
    const totalResult = await pool.query('SELECT COUNT(*) as total FROM subscribers');

    // By source
    const sourceResult = await pool.query(
      `SELECT source, COUNT(*) as count
       FROM subscribers
       GROUP BY source
       ORDER BY count DESC`
    );

    // Recent signups (last 7 days)
    const recentResult = await pool.query(
      `SELECT COUNT(*) as count
       FROM subscribers
       WHERE subscribed_at > NOW() - INTERVAL '7 days'`
    );

    res.json({
      total: parseInt(totalResult.rows[0].total),
      bySource: sourceResult.rows,
      recentWeek: parseInt(recentResult.rows[0].count)
    });
  } catch (err) {
    console.error('Error fetching subscriber stats:', err);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// Email drip stats (admin)
router.get('/api/drip/stats', async (req, res) => {
  try {
    // Overall drip stats
    const statsResult = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE status = 'pending') as pending,
        COUNT(*) FILTER (WHERE status = 'sent') as sent,
        COUNT(*) FILTER (WHERE status = 'failed') as failed,
        COUNT(*) as total
      FROM email_drip
    `);

    // By email number
    const byNumberResult = await pool.query(`
      SELECT
        email_number,
        COUNT(*) FILTER (WHERE status = 'pending') as pending,
        COUNT(*) FILTER (WHERE status = 'sent') as sent,
        COUNT(*) FILTER (WHERE status = 'failed') as failed
      FROM email_drip
      GROUP BY email_number
      ORDER BY email_number
    `);

    // Upcoming sends (next 24 hours)
    const upcomingResult = await pool.query(`
      SELECT COUNT(*) as count
      FROM email_drip
      WHERE status = 'pending'
        AND scheduled_at <= NOW() + INTERVAL '24 hours'
    `);

    res.json({
      overall: statsResult.rows[0],
      byEmailNumber: byNumberResult.rows,
      upcomingToday: parseInt(upcomingResult.rows[0].count)
    });
  } catch (err) {
    console.error('Error fetching drip stats:', err);
    res.status(500).json({ error: 'Failed to fetch drip stats' });
  }
});

// Email drip queue (admin)
router.get('/api/drip/queue', async (req, res) => {
  try {
    const { status = 'all', limit = 100 } = req.query;

    let query = `
      SELECT
        ed.id,
        ed.subscriber_id,
        s.email,
        ed.email_number,
        ed.scheduled_at,
        ed.sent_at,
        ed.status,
        ed.error_message,
        ed.created_at
      FROM email_drip ed
      JOIN subscribers s ON ed.subscriber_id = s.id
    `;

    const params = [];

    if (status !== 'all') {
      query += ' WHERE ed.status = $1';
      params.push(status);
    }

    query += ' ORDER BY ed.scheduled_at DESC LIMIT $' + (params.length + 1);
    params.push(parseInt(limit));

    const result = await pool.query(query, params);

    res.json({
      count: result.rows.length,
      emails: result.rows
    });
  } catch (err) {
    console.error('Error fetching drip queue:', err);
    res.status(500).json({ error: 'Failed to fetch drip queue' });
  }
});

// Cron endpoint to process pending drip emails
router.post('/api/cron/process-drip', async (req, res) => {
  try {
    console.log('[CRON] Processing drip emails...');
    const result = await processPendingDripEmails();

    res.json({
      success: true,
      ...result
    });
  } catch (err) {
    console.error('[CRON] Error processing drip emails:', err);
    res.status(500).json({
      success: false,
      error: err.message
    });
  }
});

// Unsubscribe from email list
router.get('/unsubscribe/:token', async (req, res) => {
  try {
    const { token } = req.params;

    // Verify and decode token
    const subscriberId = verifyUnsubscribeToken(token);

    if (!subscriberId) {
      return res.status(400).send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Invalid Unsubscribe Link - EagleTech Golf</title>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              background-color: #f5f5f5;
              display: flex;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              margin: 0;
              padding: 20px;
            }
            .container {
              background: white;
              padding: 40px;
              border-radius: 8px;
              box-shadow: 0 2px 8px rgba(0,0,0,0.1);
              max-width: 500px;
              text-align: center;
            }
            h1 { color: #dc2626; margin-top: 0; }
            p { color: #666; line-height: 1.6; }
            a { color: #1f2937; text-decoration: underline; }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>❌ Invalid Link</h1>
            <p>This unsubscribe link is invalid or has expired.</p>
            <p>If you're still receiving emails you don't want, please contact us at <a href="mailto:eagletechgolf@polsia.app">eagletechgolf@polsia.app</a></p>
          </div>
        </body>
        </html>
      `);
    }

    // Check if subscriber exists
    const subscriberResult = await pool.query(
      'SELECT email, unsubscribed FROM subscribers WHERE id = $1',
      [subscriberId]
    );

    if (subscriberResult.rows.length === 0) {
      return res.status(404).send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Subscriber Not Found - EagleTech Golf</title>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              background-color: #f5f5f5;
              display: flex;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              margin: 0;
              padding: 20px;
            }
            .container {
              background: white;
              padding: 40px;
              border-radius: 8px;
              box-shadow: 0 2px 8px rgba(0,0,0,0.1);
              max-width: 500px;
              text-align: center;
            }
            h1 { color: #666; margin-top: 0; }
            p { color: #666; line-height: 1.6; }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>🤷 Subscriber Not Found</h1>
            <p>We couldn't find a subscriber with this link.</p>
          </div>
        </body>
        </html>
      `);
    }

    const subscriber = subscriberResult.rows[0];

    if (subscriber.unsubscribed) {
      // Already unsubscribed
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Already Unsubscribed - EagleTech Golf</title>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              background-color: #f5f5f5;
              display: flex;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              margin: 0;
              padding: 20px;
            }
            .container {
              background: white;
              padding: 40px;
              border-radius: 8px;
              box-shadow: 0 2px 8px rgba(0,0,0,0.1);
              max-width: 500px;
              text-align: center;
            }
            h1 { color: #16a34a; margin-top: 0; }
            p { color: #666; line-height: 1.6; }
            a {
              display: inline-block;
              margin-top: 20px;
              padding: 12px 24px;
              background: linear-gradient(135deg, #1f2937 0%, #111827 100%);
              color: white;
              text-decoration: none;
              border-radius: 6px;
              font-weight: 600;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>✅ Already Unsubscribed</h1>
            <p>You've already unsubscribed from our emails. You won't receive any more marketing emails from us.</p>
            <a href="https://eagletechgolf.org">Return to Homepage</a>
          </div>
        </body>
        </html>
      `);
    }

    // Unsubscribe the user
    await pool.query(
      `UPDATE subscribers
       SET unsubscribed = TRUE, unsubscribed_at = NOW()
       WHERE id = $1`,
      [subscriberId]
    );

    // Cancel any pending drip emails
    await pool.query(
      `UPDATE email_drip
       SET status = 'failed', error_message = 'User unsubscribed'
       WHERE subscriber_id = $1 AND status = 'pending'`,
      [subscriberId]
    );

    console.log(`[UNSUBSCRIBE] User ${subscriber.email} (ID: ${subscriberId}) unsubscribed`);

    res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Unsubscribed Successfully - EagleTech Golf</title>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background-color: #f5f5f5;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            margin: 0;
            padding: 20px;
          }
          .container {
            background: white;
            padding: 40px;
            border-radius: 8px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            max-width: 500px;
            text-align: center;
          }
          h1 { color: #16a34a; margin-top: 0; }
          p { color: #666; line-height: 1.6; margin: 15px 0; }
          a {
            display: inline-block;
            margin-top: 20px;
            padding: 12px 24px;
            background: linear-gradient(135deg, #1f2937 0%, #111827 100%);
            color: white;
            text-decoration: none;
            border-radius: 6px;
            font-weight: 600;
          }
          .email {
            font-family: monospace;
            background: #f0f0f0;
            padding: 4px 8px;
            border-radius: 4px;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <h1>✅ You're Unsubscribed</h1>
          <p>You've been successfully removed from our email list.</p>
          <p>You won't receive any more marketing emails from EagleTech Golf at <span class="email">${subscriber.email}</span>.</p>
          <p style="font-size: 14px; color: #999; margin-top: 30px;">
            Changed your mind? Email us at <a href="mailto:eagletechgolf@polsia.app" style="display: inline; padding: 0; background: none; color: #1f2937; margin: 0;">eagletechgolf@polsia.app</a>
          </p>
          <a href="https://eagletechgolf.org">Return to Homepage</a>
        </div>
      </body>
      </html>
    `);
  } catch (err) {
    console.error('[UNSUBSCRIBE] Error:', err);
    res.status(500).send(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Error - EagleTech Golf</title>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background-color: #f5f5f5;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            margin: 0;
            padding: 20px;
          }
          .container {
            background: white;
            padding: 40px;
            border-radius: 8px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            max-width: 500px;
            text-align: center;
          }
          h1 { color: #dc2626; margin-top: 0; }
          p { color: #666; line-height: 1.6; }
        </style>
      </head>
      <body>
        <div class="container">
          <h1>❌ Error</h1>
          <p>Something went wrong. Please try again or contact us at <a href="mailto:eagletechgolf@polsia.app">eagletechgolf@polsia.app</a></p>
        </div>
      </body>
      </html>
    `);
  }
});

// ========== NEWSLETTER API ==========

// Subscribe to newsletter
router.post('/api/newsletter', async (req, res) => {
  try {
    const { email, source = 'landing_page' } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Check if already subscribed
    const existingSubscriber = await pool.query(
      'SELECT id, is_active FROM newsletter_subscribers WHERE email = $1',
      [email.toLowerCase()]
    );

    if (existingSubscriber.rows.length > 0) {
      if (existingSubscriber.rows[0].is_active) {
        return res.status(200).json({
          success: true,
          message: 'You\'re already subscribed!',
          alreadySubscribed: true
        });
      } else {
        // Reactivate subscription
        await pool.query(
          'UPDATE newsletter_subscribers SET is_active = true, updated_at = NOW() WHERE email = $1',
          [email.toLowerCase()]
        );
        return res.status(200).json({
          success: true,
          message: 'Welcome back! Your subscription has been reactivated.'
        });
      }
    }

    // Create new subscriber
    const result = await pool.query(
      `INSERT INTO newsletter_subscribers (email, source)
       VALUES ($1, $2)
       RETURNING id, created_at`,
      [email.toLowerCase(), source]
    );

    const newsletterSubscriberId = result.rows[0].id;

    // Send welcome email asynchronously (don't block response)
    sendWelcomeEmail(email.toLowerCase(), 'WELCOME10', null, source).catch(err => {
      console.error('[EMAIL] Welcome email failed for newsletter subscriber:', err);
    });

    res.status(201).json({
      success: true,
      message: 'Success! Check your email for your 10% discount code.',
      id: newsletterSubscriberId
    });
  } catch (err) {
    console.error('Error subscribing to newsletter:', err);
    res.status(500).json({ error: 'Failed to subscribe. Please try again.' });
  }
});

module.exports = router;
