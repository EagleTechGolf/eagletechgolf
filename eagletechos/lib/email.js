// Email utilities — welcome emails, drip sequences, unsubscribe tokens.
// Does NOT own: route handlers, subscriber CRUD.

const pool = require('../db');
const fetch = require('node-fetch');
const crypto = require('crypto');

// ========== EMAIL SENDING ==========

async function sendWelcomeEmail(email, discountCode, subscriberId, source) {
  // Generate unsubscribe token if we have a subscriber ID
  const unsubscribeToken = subscriberId ? generateUnsubscribeToken(subscriberId) : null;
  const unsubscribeLink = unsubscribeToken
    ? `https://eagletechgolf.org/unsubscribe/${unsubscribeToken}`
    : 'https://eagletechgolf.org/unsubscribe';

  const unsubscribeHtml = `
    <p style="margin: 16px 0 0; font-size: 12px; color: #999; text-align: center;">
      Don't want these emails? <a href="${unsubscribeLink}" style="color: #666; text-decoration: underline;">Unsubscribe</a>
    </p>`;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f5f5f5;">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">
        <tr>
          <td style="padding: 40px 30px; text-align: center; background: linear-gradient(135deg, #1f2937 0%, #111827 100%);">
            <h1 style="margin: 0; font-size: 28px; font-weight: 700; color: #ffffff; letter-spacing: -0.5px;">
              EagleTech Golf
            </h1>
            <p style="margin: 8px 0 0; font-size: 15px; color: #9ca3af; font-weight: 400;">Premium Golf Apparel</p>
          </td>
        </tr>
        <tr>
          <td style="padding: 40px 30px;">
            <h2 style="margin: 0 0 16px; font-size: 22px; font-weight: 700; color: #111827;">
              Welcome — here's 10% off your first order.
            </h2>
            <p style="margin: 0 0 20px; font-size: 15px; line-height: 1.7; color: #4b5563;">
              We build golf apparel for players who care about performance and style on the course. Every piece is designed with serious golfers in mind — clean cuts, technical fabrics, and details that matter when you're playing your best round.
            </p>
            <p style="margin: 0 0 28px; font-size: 15px; line-height: 1.7; color: #4b5563;">
              As a thank-you for joining, use this exclusive code at checkout:
            </p>
            <div style="text-align: center; margin: 0 0 28px; padding: 24px 20px; background-color: #f0fdf4; border: 2px dashed #16a34a; border-radius: 8px;">
              <p style="margin: 0 0 8px; font-size: 13px; font-weight: 600; color: #15803d; text-transform: uppercase; letter-spacing: 1px;">Your Discount Code</p>
              <p style="margin: 0; font-size: 32px; font-weight: 800; color: #16a34a; font-family: 'Courier New', monospace; letter-spacing: 4px;">
                ${discountCode}
              </p>
              <p style="margin: 8px 0 0; font-size: 13px; color: #6b7280;">10% off your first order · No minimum</p>
            </div>
            <div style="text-align: center; margin: 0 0 28px;">
              <a href="https://eagletechgolf.org/catalog" style="display: inline-block; padding: 15px 36px; background: linear-gradient(135deg, #1f2937 0%, #111827 100%); color: #ffffff; text-decoration: none; font-weight: 600; border-radius: 8px; font-size: 16px;">
                Shop the Catalog →
              </a>
            </div>
            <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #9ca3af; text-align: center;">
              Apply <strong style="color: #6b7280;">${discountCode}</strong> at checkout. One-time use, valid on any order.
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding: 20px 30px; text-align: center; background-color: #f9fafb; border-top: 1px solid #e5e7eb;">
            <p style="margin: 0; font-size: 13px; color: #9ca3af;">
              © 2026 EagleTech Golf. All rights reserved.
            </p>
            ${unsubscribeHtml}
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  const textContent = `Welcome to EagleTech Golf — here's 10% off

We build premium golf apparel for players who care about performance and style on the course.

YOUR DISCOUNT CODE: ${discountCode}
10% off your first order · No minimum · One-time use

Apply ${discountCode} at checkout.

Shop the catalog: https://eagletechgolf.org/catalog

---
© 2026 EagleTech Golf
Unsubscribe: ${unsubscribeLink}`;

  try {
    const response = await fetch('https://polsia.com/api/proxy/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.POLSIA_API_KEY}`
      },
      body: JSON.stringify({
        to: email,
        subject: 'Welcome to EagleTech Golf — here\'s 10% off',
        body: textContent,
        html: htmlContent,
        transactional: true,
        metadata: { source: source || 'unknown', discount_code: discountCode }
      })
    });

    const result = await response.json();

    if (!response.ok) {
      console.error('[EMAIL] Failed to send welcome email:', result);
      return false;
    }

    console.log(`[EMAIL] Welcome email sent to ${email} (source: ${source || 'unknown'}) with code ${discountCode}`);
    return true;
  } catch (err) {
    console.error('[EMAIL] Error sending welcome email:', err);
    return false;
  }
}

// ========== EMAIL DRIP SEQUENCE ==========

// Schedule drip emails for a new subscriber
async function scheduleDripEmails(subscriberId, email) {
  try {
    const now = new Date();
    const dripSchedule = [
      { email_number: 2, days: 3 },   // Email 2: Day 3
      { email_number: 3, days: 7 },   // Email 3: Day 7
      { email_number: 4, days: 14 }   // Email 4: Day 14
    ];

    for (const { email_number, days } of dripSchedule) {
      const scheduledAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

      await pool.query(
        `INSERT INTO email_drip (subscriber_id, email_number, scheduled_at, status)
         VALUES ($1, $2, $3, 'pending')`,
        [subscriberId, email_number, scheduledAt]
      );
    }

    console.log(`[DRIP] Scheduled 3 follow-up emails for subscriber ${subscriberId} (${email})`);
    return true;
  } catch (err) {
    console.error('[DRIP] Error scheduling drip emails:', err);
    return false;
  }
}

// Generate unsubscribe token for a subscriber
function generateUnsubscribeToken(subscriberId) {
  // Simple token: base64(subscriberId:timestamp:hash)
  const timestamp = Date.now();
  const secret = process.env.POLSIA_API_KEY || 'fallback-secret';
  const hash = crypto
    .createHmac('sha256', secret)
    .update(`${subscriberId}:${timestamp}`)
    .digest('hex')
    .substring(0, 16);

  return Buffer.from(`${subscriberId}:${timestamp}:${hash}`).toString('base64url');
}

// Verify and decode unsubscribe token
function verifyUnsubscribeToken(token) {
  try {
    const decoded = Buffer.from(token, 'base64url').toString('utf-8');
    const [subscriberId, timestamp, hash] = decoded.split(':');

    const secret = process.env.POLSIA_API_KEY || 'fallback-secret';
    const expectedHash = crypto
      .createHmac('sha256', secret)
      .update(`${subscriberId}:${timestamp}`)
      .digest('hex')
      .substring(0, 16);

    if (hash === expectedHash) {
      return parseInt(subscriberId, 10);
    }
    return null;
  } catch {
    return null;
  }
}

// Get email content for each drip sequence number
function getDripEmailContent(emailNumber, unsubscribeToken) {
  const baseStyles = {
    header: "padding: 40px 30px; text-align: center; background: linear-gradient(135deg, #1f2937 0%, #111827 100%);",
    body: "padding: 40px 30px;",
    footer: "padding: 20px 30px; text-align: center; background-color: #f5f5f5; border-top: 1px solid #e0e0e0;",
    button: "display: inline-block; padding: 14px 32px; background: linear-gradient(135deg, #1f2937 0%, #111827 100%); color: #ffffff; text-decoration: none; font-weight: 600; border-radius: 8px; font-size: 16px; margin: 10px;"
  };

  const unsubscribeLink = `https://eagletechgolf.org/unsubscribe/${unsubscribeToken}`;
  const unsubscribeHtml = `<p style="margin: 20px 0 0; font-size: 12px; color: #999;">
    Don't want these emails? <a href="${unsubscribeLink}" style="color: #666; text-decoration: underline;">Unsubscribe</a>
  </p>`;

  if (emailNumber === 2) {
    // Day 3: Our Bestsellers
    return {
      subject: "The gear golfers are talking about",
      html: `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f5f5f5;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">
    <tr>
      <td style="${baseStyles.header}">
        <h1 style="margin: 0; font-size: 28px; font-weight: 700; color: #ffffff;">Our Bestsellers ⭐</h1>
      </td>
    </tr>
    <tr>
      <td style="${baseStyles.body}">
        <p style="margin: 0 0 20px; font-size: 16px; line-height: 1.6; color: #333;">
          Wondering where to start? These are the favorites that keep golfers coming back:
        </p>

        <div style="margin: 30px 0; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
          <h3 style="margin: 0 0 10px; font-size: 18px; color: #1f2937;">🏌️ Eagle Performance Polo</h3>
          <p style="margin: 0 0 15px; font-size: 14px; color: #666;">Premium moisture-wicking fabric meets classic style. Perfect for any course.</p>
          <a href="https://eagletechgolf.org/catalog" style="${baseStyles.button}">Shop Now</a>
        </div>

        <div style="margin: 30px 0; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
          <h3 style="margin: 0 0 10px; font-size: 18px; color: #1f2937;">⛳ Eagle Pro Driver</h3>
          <p style="margin: 0 0 15px; font-size: 14px; color: #666;">Advanced titanium construction for maximum distance and forgiveness.</p>
          <a href="https://eagletechgolf.org/catalog" style="${baseStyles.button}">Shop Now</a>
        </div>

        <div style="margin: 30px 0; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
          <h3 style="margin: 0 0 10px; font-size: 18px; color: #1f2937;">🎒 Premium Golf Bag</h3>
          <p style="margin: 0 0 15px; font-size: 14px; color: #666;">14-way divider system with cart strap and rain hood. Tour-grade quality.</p>
          <a href="https://eagletechgolf.org/catalog" style="${baseStyles.button}">Shop Now</a>
        </div>

        <p style="margin: 30px 0 0; font-size: 14px; line-height: 1.6; color: #666; text-align: center;">
          Remember: Your <strong>WELCOME10</strong> code is still active!
        </p>
      </td>
    </tr>
    <tr>
      <td style="${baseStyles.footer}">
        <p style="margin: 0; font-size: 13px; color: #999;">© 2026 EagleTech Golf. All rights reserved.</p>
        ${unsubscribeHtml}
      </td>
    </tr>
  </table>
</body>
</html>`,
      body: `Our Bestsellers

Wondering where to start? These are the favorites that keep golfers coming back:

🏌️ EAGLE PERFORMANCE POLO
Premium moisture-wicking fabric meets classic style. Perfect for any course.
→ https://eagletechgolf.org/catalog

⛳ EAGLE PRO DRIVER
Advanced titanium construction for maximum distance and forgiveness.
→ https://eagletechgolf.org/catalog

🎒 PREMIUM GOLF BAG
14-way divider system with cart strap and rain hood. Tour-grade quality.
→ https://eagletechgolf.org/catalog

Remember: Your WELCOME10 code is still active!

---
© 2026 EagleTech Golf
Unsubscribe: ${unsubscribeLink}`
    };
  } else if (emailNumber === 3) {
    // Day 7: Golf Tips + Gear Guide
    return {
      subject: "Quick tip to improve your game",
      html: `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f5f5f5;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">
    <tr>
      <td style="${baseStyles.header}">
        <h1 style="margin: 0; font-size: 28px; font-weight: 700; color: #ffffff;">Level Up Your Game 🏌️</h1>
      </td>
    </tr>
    <tr>
      <td style="${baseStyles.body}">
        <h2 style="margin: 0 0 15px; font-size: 20px; color: #1f2937;">⛳ Pro Tip: Master Your Grip</h2>
        <p style="margin: 0 0 15px; font-size: 16px; line-height: 1.6; color: #333;">
          Your grip is the foundation of every shot. Here's what the pros know:
        </p>
        <ul style="margin: 0 0 25px; padding-left: 20px; font-size: 15px; line-height: 1.8; color: #333;">
          <li><strong>Neutral position:</strong> See 2-3 knuckles on your lead hand</li>
          <li><strong>Light pressure:</strong> Firm enough to control, light enough to swing freely</li>
          <li><strong>Consistent placement:</strong> Same grip every time builds muscle memory</li>
        </ul>

        <div style="margin: 30px 0; padding: 20px; background-color: #f0fdf4; border-left: 4px solid #16a34a; border-radius: 4px;">
          <h3 style="margin: 0 0 10px; font-size: 16px; color: #1f2937;">📚 Want more tips like this?</h3>
          <p style="margin: 0; font-size: 14px; color: #666;">
            Check out our <a href="https://eagletechgolf.org/blog" style="color: #16a34a; text-decoration: underline;">golf blog</a> for technique guides, gear reviews, and course strategies.
          </p>
        </div>

        <h3 style="margin: 30px 0 15px; font-size: 18px; color: #1f2937;">Gear That Helps: Our Recommendations</h3>

        <div style="margin: 20px 0; padding: 15px; border: 1px solid #e0e0e0; border-radius: 8px;">
          <p style="margin: 0 0 10px; font-size: 15px; color: #333;"><strong>For Better Control:</strong> Eagle Performance Glove</p>
          <a href="https://eagletechgolf.org/catalog" style="${baseStyles.button}">Shop Gloves</a>
        </div>

        <div style="margin: 20px 0; padding: 15px; border: 1px solid #e0e0e0; border-radius: 8px;">
          <p style="margin: 0 0 10px; font-size: 15px; color: #333;"><strong>For Consistent Practice:</strong> Training Aid Bundle</p>
          <a href="https://eagletechgolf.org/catalog" style="${baseStyles.button}">View Training Gear</a>
        </div>

        <p style="margin: 30px 0 0; font-size: 14px; line-height: 1.6; color: #666; text-align: center;">
          Don't forget: <strong>WELCOME10</strong> saves you 10% on your first order
        </p>
      </td>
    </tr>
    <tr>
      <td style="${baseStyles.footer}">
        <p style="margin: 0; font-size: 13px; color: #999;">© 2026 EagleTech Golf. All rights reserved.</p>
        ${unsubscribeHtml}
      </td>
    </tr>
  </table>
</body>
</html>`,
      body: `Level Up Your Game

⛳ PRO TIP: MASTER YOUR GRIP

Your grip is the foundation of every shot. Here's what the pros know:

• Neutral position: See 2-3 knuckles on your lead hand
• Light pressure: Firm enough to control, light enough to swing freely
• Consistent placement: Same grip every time builds muscle memory

📚 Want more tips? Check out our golf blog for technique guides, gear reviews, and course strategies.
→ https://eagletechgolf.org/blog

GEAR THAT HELPS:

✓ For Better Control: Eagle Performance Glove
✓ For Consistent Practice: Training Aid Bundle

Shop now: https://eagletechgolf.org/catalog

Don't forget: WELCOME10 saves you 10% on your first order

---
© 2026 EagleTech Golf
Unsubscribe: ${unsubscribeLink}`
    };
  } else if (emailNumber === 4) {
    // Day 14: Last Chance discount urgency
    return {
      subject: "Your discount is about to expire",
      html: `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f5f5f5;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">
    <tr>
      <td style="${baseStyles.header}">
        <h1 style="margin: 0; font-size: 28px; font-weight: 700; color: #ffffff;">⏰ Last Chance!</h1>
      </td>
    </tr>
    <tr>
      <td style="${baseStyles.body}">
        <p style="margin: 0 0 20px; font-size: 16px; line-height: 1.6; color: #333;">
          Your <strong>10% welcome discount</strong> won't last forever.
        </p>

        <div style="text-align: center; margin: 30px 0; padding: 25px; background-color: #fef2f2; border: 2px solid #dc2626; border-radius: 8px;">
          <p style="margin: 0 0 10px; font-size: 18px; font-weight: 600; color: #dc2626;">🔥 Expiring Soon</p>
          <p style="margin: 0; font-size: 32px; font-weight: 700; color: #1f2937; font-family: 'Courier New', monospace; letter-spacing: 2px;">
            WELCOME10
          </p>
          <p style="margin: 10px 0 0; font-size: 14px; color: #666;">10% off your first order</p>
        </div>

        <p style="margin: 20px 0; font-size: 16px; line-height: 1.6; color: #333;">
          We wanted to make sure you didn't miss out. This is your <strong>final reminder</strong> to save on premium golf gear.
        </p>

        <div style="text-align: center; margin: 30px 0;">
          <a href="https://eagletechgolf.org/catalog" style="${baseStyles.button}">Shop Now & Save</a>
        </div>

        <div style="margin: 30px 0; padding: 20px; background-color: #f5f5f5; border-radius: 8px;">
          <p style="margin: 0 0 10px; font-size: 14px; font-weight: 600; color: #1f2937;">Why golfers choose Eagle Tech:</p>
          <ul style="margin: 0; padding-left: 20px; font-size: 14px; line-height: 1.8; color: #666;">
            <li>Premium quality that performs on the course</li>
            <li>Styles that transition from fairway to clubhouse</li>
            <li>Gear trusted by serious golfers nationwide</li>
          </ul>
        </div>

        <p style="margin: 30px 0 0; font-size: 14px; line-height: 1.6; color: #999; text-align: center; font-style: italic;">
          This is the last time we'll email you about this discount.
        </p>
      </td>
    </tr>
    <tr>
      <td style="${baseStyles.footer}">
        <p style="margin: 0; font-size: 13px; color: #999;">© 2026 EagleTech Golf. All rights reserved.</p>
        ${unsubscribeHtml}
      </td>
    </tr>
  </table>
</body>
</html>`,
      body: `⏰ LAST CHANCE!

Your 10% welcome discount won't last forever.

🔥 EXPIRING SOON
Code: WELCOME10
Save 10% on your first order

We wanted to make sure you didn't miss out. This is your FINAL REMINDER to save on premium golf gear.

Shop now: https://eagletechgolf.org/catalog

WHY GOLFERS CHOOSE EAGLE TECH:
✓ Premium quality that performs on the course
✓ Styles that transition from fairway to clubhouse
✓ Gear trusted by serious golfers nationwide

This is the last time we'll email you about this discount.

---
© 2026 EagleTech Golf
Unsubscribe: ${unsubscribeLink}`
    };
  }

  return null;
}

// Send a single drip email
async function sendDripEmail(dripId, subscriberId, email, emailNumber) {
  try {
    // Generate unsubscribe token
    const unsubscribeToken = generateUnsubscribeToken(subscriberId);

    // Get email content
    const content = getDripEmailContent(emailNumber, unsubscribeToken);
    if (!content) {
      throw new Error(`No content defined for email number ${emailNumber}`);
    }

    // Send via Polsia email proxy
    const response = await fetch('https://polsia.com/api/proxy/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.POLSIA_API_KEY}`
      },
      body: JSON.stringify({
        to: email,
        subject: content.subject,
        body: content.body,
        html: content.html,
        transactional: true
      })
    });

    const result = await response.json();

    if (!response.ok) {
      console.error(`[DRIP] Failed to send email ${emailNumber} to ${email}:`, result);

      // Mark as failed
      await pool.query(
        `UPDATE email_drip
         SET status = 'failed', error_message = $1
         WHERE id = $2`,
        [result.error || 'Unknown error', dripId]
      );
      return false;
    }

    // Mark as sent
    await pool.query(
      `UPDATE email_drip
       SET status = 'sent', sent_at = NOW()
       WHERE id = $1`,
      [dripId]
    );

    console.log(`[DRIP] Sent email ${emailNumber} to ${email} (drip_id: ${dripId})`);
    return true;
  } catch (err) {
    console.error(`[DRIP] Error sending email ${emailNumber}:`, err);

    // Mark as failed
    try {
      await pool.query(
        `UPDATE email_drip
         SET status = 'failed', error_message = $1
         WHERE id = $2`,
        [err.message, dripId]
      );
    } catch (updateErr) {
      console.error('[DRIP] Failed to update drip status:', updateErr);
    }

    return false;
  }
}

// Process pending drip emails (called by cron)
async function processPendingDripEmails() {
  try {
    // Find all pending emails that are due to be sent
    const result = await pool.query(
      `SELECT ed.id, ed.subscriber_id, ed.email_number, s.email, s.unsubscribed
       FROM email_drip ed
       JOIN subscribers s ON ed.subscriber_id = s.id
       WHERE ed.status = 'pending'
         AND ed.scheduled_at <= NOW()
         AND s.unsubscribed = FALSE
       ORDER BY ed.scheduled_at ASC
       LIMIT 50`
    );

    if (result.rows.length === 0) {
      console.log('[DRIP] No pending emails to process');
      return { processed: 0, sent: 0, failed: 0 };
    }

    console.log(`[DRIP] Processing ${result.rows.length} pending emails...`);

    let sent = 0;
    let failed = 0;

    for (const row of result.rows) {
      const success = await sendDripEmail(
        row.id,
        row.subscriber_id,
        row.email,
        row.email_number
      );

      if (success) {
        sent++;
      } else {
        failed++;
      }

      // Rate limit: small delay between emails
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    console.log(`[DRIP] Batch complete: ${sent} sent, ${failed} failed`);
    return { processed: result.rows.length, sent, failed };
  } catch (err) {
    console.error('[DRIP] Error processing pending emails:', err);
    return { processed: 0, sent: 0, failed: 0, error: err.message };
  }
}

module.exports = {
  sendWelcomeEmail,
  scheduleDripEmails,
  generateUnsubscribeToken,
  verifyUnsubscribeToken,
  getDripEmailContent,
  sendDripEmail,
  processPendingDripEmails
};
