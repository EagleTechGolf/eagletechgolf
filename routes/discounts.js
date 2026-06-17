/**
 * Discount code routes — validation and admin CRUD.
 * Does NOT own: order processing, checkout flow.
 */

const express = require('express');
const pool = require('../db');

const router = express.Router();

// Validate and get discount code details
router.post('/api/discount/validate', async (req, res) => {
  try {
    const { code, order_total_cents } = req.body;

    if (!code) {
      return res.status(400).json({ error: 'Discount code is required' });
    }

    // Fetch the discount code
    const result = await pool.query(
      `SELECT id, code, type, value, min_order_cents, max_uses, used_count, active, expires_at
       FROM discount_codes
       WHERE UPPER(code) = UPPER($1)`,
      [code.trim()]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Invalid discount code' });
    }

    const discount = result.rows[0];

    // Validate discount is active
    if (!discount.active) {
      return res.status(400).json({ error: 'This discount code is no longer active' });
    }

    // Validate expiration date
    if (discount.expires_at && new Date(discount.expires_at) < new Date()) {
      return res.status(400).json({ error: 'This discount code has expired' });
    }

    // Validate max uses
    if (discount.max_uses && discount.used_count >= discount.max_uses) {
      return res.status(400).json({ error: 'This discount code has reached its usage limit' });
    }

    // Validate minimum order amount
    if (order_total_cents && discount.min_order_cents && order_total_cents < discount.min_order_cents) {
      const minOrderUSD = (discount.min_order_cents / 100).toFixed(2);
      return res.status(400).json({ error: `Minimum order of $${minOrderUSD} required for this code` });
    }

    // Calculate discount amount
    let discount_amount_cents = 0;
    if (discount.type === 'percentage') {
      discount_amount_cents = Math.round((order_total_cents * discount.value) / 100);
    } else if (discount.type === 'fixed') {
      discount_amount_cents = discount.value;
    }

    // Ensure discount doesn't exceed order total
    const final_total_cents = Math.max(0, order_total_cents - discount_amount_cents);

    res.json({
      valid: true,
      code: discount.code,
      type: discount.type,
      value: discount.value,
      discount_amount_cents,
      original_total_cents: order_total_cents,
      final_total_cents,
      discount_amount_usd: (discount_amount_cents / 100).toFixed(2),
      final_total_usd: (final_total_cents / 100).toFixed(2)
    });
  } catch (err) {
    console.error('Error validating discount code:', err);
    res.status(500).json({ error: 'Failed to validate discount code' });
  }
});

// ========== ADMIN DISCOUNT MANAGEMENT ==========

// Get all discount codes (admin)
router.get('/api/admin/discounts', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, code, type, value, min_order_cents, max_uses, used_count, active, expires_at, created_at
       FROM discount_codes
       ORDER BY created_at DESC
       LIMIT 100`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching discount codes:', err);
    res.status(500).json({ error: 'Failed to fetch discount codes' });
  }
});

// Create new discount code (admin)
router.post('/api/admin/discounts', async (req, res) => {
  try {
    const { code, type, value, min_order_cents, max_uses, expires_at } = req.body;

    if (!code || !type || !value) {
      return res.status(400).json({ error: 'Code, type, and value are required' });
    }

    if (!['percentage', 'fixed'].includes(type)) {
      return res.status(400).json({ error: 'Type must be "percentage" or "fixed"' });
    }

    const result = await pool.query(
      `INSERT INTO discount_codes (code, type, value, min_order_cents, max_uses, expires_at)
       VALUES ($1, UPPER($2), $3, $4, $5, $6)
       RETURNING *`,
      [code.toUpperCase().trim(), type, value, min_order_cents || 0, max_uses || null, expires_at || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.constraint === 'discount_codes_code_key') {
      return res.status(400).json({ error: 'Discount code already exists' });
    }
    console.error('Error creating discount code:', err);
    res.status(500).json({ error: 'Failed to create discount code' });
  }
});

// Update discount code (admin)
router.put('/api/admin/discounts/:id', async (req, res) => {
  try {
    const { active, expires_at } = req.body;
    const { id } = req.params;

    const result = await pool.query(
      `UPDATE discount_codes
       SET active = COALESCE($1, active), expires_at = COALESCE($2, expires_at), updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [active !== undefined ? active : null, expires_at || null, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Discount code not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating discount code:', err);
    res.status(500).json({ error: 'Failed to update discount code' });
  }
});

module.exports = router;
