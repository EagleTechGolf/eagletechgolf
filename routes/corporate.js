/**
 * Corporate inquiries route — B2B bulk order form submissions.
 * Does NOT own: newsletter, customer records, product catalog.
 */
const express = require('express');
const pool = require('../db');

const router = express.Router();

// Submit B2B inquiry form
router.post('/api/corporate/inquiry', async (req, res) => {
  try {
    const { name, email, company, estimated_quantity, inquiry_type, message } = req.body;

    if (!name || !email || !company) {
      return res.status(400).json({ error: 'Name, email, and company are required' });
    }

    const validTypes = ['tournament', 'corporate_outing', 'pro_shop', 'other'];
    const type = validTypes.includes(inquiry_type) ? inquiry_type : 'other';

    const result = await pool.query(
      `INSERT INTO corporate_inquiries (name, email, company, estimated_quantity, inquiry_type, message)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, created_at`,
      [name, email, company, estimated_quantity || null, type, message || null]
    );

    res.status(201).json({
      success: true,
      message: 'Thank you for your inquiry! We will be in touch within 1-2 business days.',
      id: result.rows[0].id
    });
  } catch (err) {
    console.error('Error creating corporate inquiry:', err);
    res.status(500).json({ error: 'Failed to submit inquiry. Please try again or email us directly.' });
  }
});

// Get all corporate inquiries (admin)
router.get('/api/corporate/inquiries', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, company, estimated_quantity, inquiry_type, message, status, created_at, updated_at
       FROM corporate_inquiries
       ORDER BY created_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching corporate inquiries:', err);
    res.status(500).json({ error: 'Failed to fetch inquiries' });
  }
});

// Update inquiry status (admin)
router.patch('/api/corporate/inquiries/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const validStatuses = ['new', 'contacted', 'quoted', 'closed'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const result = await pool.query(
      `UPDATE corporate_inquiries
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, status`,
      [status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Inquiry not found' });
    }

    res.json({ success: true, inquiry: result.rows[0] });
  } catch (err) {
    console.error('Error updating corporate inquiry:', err);
    res.status(500).json({ error: 'Failed to update inquiry' });
  }
});

// Get top products for B2B showcase
router.get('/api/corporate/showcase', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, slug, price_cents, image_url, category
       FROM products
       WHERE image_url IS NOT NULL
         AND image_url NOT LIKE '%placeholder%'
         AND (category = 'apparel' OR category = 'accessories')
       ORDER BY price_cents DESC
       LIMIT 6`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching corporate showcase products:', err);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

module.exports = router;