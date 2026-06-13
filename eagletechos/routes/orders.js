/**
 * Order routes — order creation, retrieval, admin management.
 * Does NOT own: checkout/payment flow (routes/checkout.js), product catalog.
 */

const express = require('express');
const crypto = require('crypto');
const pool = require('../db');
const { trackEvent } = require('../db/tracking');

const router = express.Router();

// Create an order from cart
router.post('/api/orders', async (req, res) => {
  try {
    const { customer_email, customer_name, items, total_cents } = req.body;

    if (!customer_email || !items || items.length === 0) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const result = await pool.query(
      `INSERT INTO orders (customer_email, customer_name, items, total_cents, status)
       VALUES ($1, $2, $3, $4, 'pending')
       RETURNING *`,
      [customer_email, customer_name, JSON.stringify(items), total_cents]
    );

    const order = result.rows[0];

    // Track add to cart event
    const ip = req.ip || req.connection.remoteAddress || '';
    const userAgent = req.headers['user-agent'] || '';
    const sessionId = crypto.createHash('md5').update(ip + userAgent).digest('hex');

    trackEvent('add_to_cart', {
      sessionId,
      userEmail: customer_email,
      pagePath: req.path,
      metadata: {
        order_id: order.id,
        items_count: items.length,
        total_cents: total_cents,
        items: items.map(i => ({ product_id: i.product_id, quantity: i.quantity }))
      }
    }).catch(err => console.error('Add to cart tracking failed:', err.message));

    res.status(201).json(order);
  } catch (err) {
    console.error('Error creating order:', err);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// Get order details
router.get('/api/orders/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM orders WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error fetching order:', err);
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

// Get all orders (admin)
router.get('/api/admin/orders', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, customer_email, customer_name, total_cents, status, created_at FROM orders ORDER BY created_at DESC LIMIT 100'
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching orders:', err);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// Update order status (admin)
router.put('/api/admin/orders/:id', async (req, res) => {
  try {
    const { status } = req.body;

    if (!['pending', 'paid', 'completed', 'fulfilled', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const result = await pool.query(
      `UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [status, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating order:', err);
    res.status(500).json({ error: 'Failed to update order' });
  }
});

module.exports = router;
