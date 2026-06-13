/**
 * Abandoned cart recovery — recovery emails for stale pending orders.
 * Does NOT own: order CRUD, checkout flow.
 */
const express = require('express');
const pool = require('../db');
const fetch = require('node-fetch');

const router = express.Router();

// ========== ABANDONED CART RECOVERY ==========

async function buildRecoveryEmailHtml(order, checkoutUrl) {
  const itemsArray = Array.isArray(order.items) ? order.items : JSON.parse(order.items || '[]');
  const totalUSD = (order.total_cents / 100).toFixed(2);

  const itemRows = itemsArray.map(item => {
    const itemPrice = item.price_cents ? `$${(item.price_cents / 100).toFixed(2)}` : '';
    return `
      <tr>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0; font-size: 15px; color: #333;">
          ${item.name || item.product_name || 'Golf Item'}${item.quantity > 1 ? ` × ${item.quantity}` : ''}
        </td>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0; font-size: 15px; color: #333; text-align: right; white-space: nowrap;">
          ${itemPrice}
        </td>
      </tr>`;
  }).join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f5f5f5;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">
    <tr>
      <td style="padding: 40px 30px; text-align: center; background: linear-gradient(135deg, #1f2937 0%, #111827 100%);">
        <h1 style="margin: 0 0 8px; font-size: 28px; font-weight: 700; color: #ffffff;">EagleTech Golf ⛳</h1>
        <p style="margin: 0; font-size: 15px; color: #9ca3af;">Your cart is waiting for you</p>
      </td>
    </tr>
    <tr>
      <td style="padding: 40px 30px;">
        <h2 style="margin: 0 0 16px; font-size: 22px; color: #1f2937;">
          Still interested? Your order is waiting.
        </h2>
        <p style="margin: 0 0 28px; font-size: 16px; line-height: 1.6; color: #555;">
          You left some great gear in your cart. We saved it for you — and we want to make sure you don't miss out.
        </p>

        <!-- Cart Summary -->
        <div style="margin: 0 0 28px; padding: 24px; background-color: #f9fafb; border-radius: 8px; border: 1px solid #e5e7eb;">
          <h3 style="margin: 0 0 16px; font-size: 16px; font-weight: 600; color: #1f2937;">🛒 Your Cart</h3>
          <table width="100%" cellpadding="0" cellspacing="0">
            ${itemRows}
            <tr>
              <td style="padding: 14px 0 0; font-size: 16px; font-weight: 700; color: #1f2937;">Total</td>
              <td style="padding: 14px 0 0; font-size: 16px; font-weight: 700; color: #1f2937; text-align: right;">$${totalUSD}</td>
            </tr>
          </table>
        </div>

        <!-- Discount Code Incentive -->
        <div style="margin: 0 0 28px; padding: 20px; background-color: #f0fdf4; border-left: 4px solid #16a34a; border-radius: 4px; text-align: center;">
          <p style="margin: 0 0 8px; font-size: 14px; color: #555;">Special offer — use this code at checkout:</p>
          <p style="margin: 0 0 6px; font-size: 30px; font-weight: 700; color: #16a34a; font-family: 'Courier New', monospace; letter-spacing: 2px;">WELCOME10</p>
          <p style="margin: 0; font-size: 13px; color: #666;">10% off your order — applied automatically at checkout</p>
        </div>

        <!-- CTA -->
        <div style="text-align: center; margin: 0 0 28px;">
          <a href="${checkoutUrl}" style="display: inline-block; padding: 16px 40px; background: linear-gradient(135deg, #1f2937 0%, #111827 100%); color: #ffffff; text-decoration: none; font-weight: 700; border-radius: 8px; font-size: 17px; letter-spacing: 0.3px;">
            Complete My Order →
          </a>
        </div>

        <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #9ca3af; text-align: center;">
          Questions? Reply to this email or visit <a href="https://eagletechgolf.org" style="color: #6b7280; text-decoration: underline;">eagletech-golf.polsia.app</a>
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding: 20px 30px; text-align: center; background-color: #f5f5f5; border-top: 1px solid #e0e0e0;">
        <p style="margin: 0; font-size: 12px; color: #9ca3af;">
          © 2026 EagleTech Golf. Premium golf apparel &amp; gear.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildRecoveryEmailText(order, checkoutUrl) {
  const itemsArray = Array.isArray(order.items) ? order.items : JSON.parse(order.items || '[]');
  const totalUSD = (order.total_cents / 100).toFixed(2);
  const itemList = itemsArray.map(item =>
    `  - ${item.name || item.product_name || 'Golf Item'}${item.quantity > 1 ? ` × ${item.quantity}` : ''}`
  ).join('\n');

  return `Still interested? Your EagleTech Golf order is waiting.

You left some great gear in your cart. We saved it for you.

YOUR CART:
${itemList}
Total: $${totalUSD}

🎁 SPECIAL OFFER: Use code WELCOME10 at checkout for 10% off!

Complete your order here:
${checkoutUrl}

Questions? Reply to this email.

---
EagleTech Golf — https://eagletechgolf.org`;
}

async function sendAbandonedCartRecoveryEmails() {
  console.log('[RECOVERY] Checking for abandoned cart orders...');

  try {
    // Find pending orders >24h old that haven't had a recovery email sent
    const result = await pool.query(`
      SELECT id, customer_email, customer_name, items, total_cents, stripe_session_id, created_at
      FROM orders
      WHERE status = 'pending'
        AND created_at < NOW() - INTERVAL '24 hours'
        AND recovery_email_sent_at IS NULL
        AND customer_email IS NOT NULL
        AND customer_email != ''
      ORDER BY created_at ASC
    `);

    const pendingOrders = result.rows;
    console.log(`[RECOVERY] Found ${pendingOrders.length} abandoned order(s) eligible for recovery email`);

    if (pendingOrders.length === 0) {
      return { sent: 0, skipped: 0 };
    }

    let sent = 0;
    let skipped = 0;

    for (const order of pendingOrders) {
      try {
        // Build checkout URL — reuse existing stripe_session_id if present, otherwise link to cart
        let checkoutUrl;
        if (order.stripe_session_id && order.stripe_session_id.startsWith('https://')) {
          checkoutUrl = order.stripe_session_id;
        } else {
          // Link to cart page with order pre-loaded
          checkoutUrl = `https://eagletechgolf.org/cart?order_id=${order.id}&discount=WELCOME10`;
        }

        const html = await buildRecoveryEmailHtml(order, checkoutUrl);
        const text = buildRecoveryEmailText(order, checkoutUrl);

        const emailResponse = await fetch('https://polsia.com/api/proxy/email/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${process.env.POLSIA_API_KEY}`
          },
          body: JSON.stringify({
            to: order.customer_email,
            subject: "Still interested? Your EagleTech Golf order is waiting",
            body: text,
            html: html,
            transactional: true
          })
        });

        const emailResult = await emailResponse.json();

        if (emailResponse.ok) {
          // Mark recovery email sent
          await pool.query(
            'UPDATE orders SET recovery_email_sent_at = NOW(), updated_at = NOW() WHERE id = $1',
            [order.id]
          );
          console.log(`[RECOVERY] ✓ Recovery email sent to ${order.customer_email} for order #${order.id} ($${(order.total_cents / 100).toFixed(2)})`);
          sent++;
        } else {
          console.error(`[RECOVERY] ✗ Failed to send recovery email for order #${order.id}: ${JSON.stringify(emailResult)}`);
          skipped++;
        }
      } catch (orderErr) {
        console.error(`[RECOVERY] ✗ Error processing order #${order.id}:`, orderErr.message);
        skipped++;
      }
    }

    console.log(`[RECOVERY] Done. Sent: ${sent}, Skipped: ${skipped}`);
    return { sent, skipped, total: pendingOrders.length };

  } catch (err) {
    console.error('[RECOVERY] Fatal error:', err.message);
    throw err;
  }
}

// Cron endpoint for abandoned cart recovery (called daily)
router.post('/api/cron/recovery-emails', async (req, res) => {
  try {
    console.log('[CRON] Running abandoned cart recovery...');
    const result = await sendAbandonedCartRecoveryEmails();
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('[CRON] Recovery email error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Also expose a manual trigger (admin use)
router.post('/api/admin/send-recovery-emails', async (req, res) => {
  try {
    const result = await sendAbandonedCartRecoveryEmails();
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('[ADMIN] Recovery email error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
module.exports.sendAbandonedCartRecoveryEmails = sendAbandonedCartRecoveryEmails;
