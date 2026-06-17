/**
 * Contact form routes — landing page inquiries.
 * Does NOT own: customer CRUD, email sending.
 */
const express = require('express');
const pool = require('../db');

const router = express.Router();

// Create contact inquiry (landing page form)
router.post('/api/contacts', async (req, res) => {
  try {
    const { name, email, phone, interest, message } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required' });
    }

    const result = await pool.query(
      `INSERT INTO contacts (name, email, phone, interest, message)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, created_at`,
      [name, email, phone || null, interest || null, message || null]
    );

    res.status(201).json({
      success: true,
      message: 'Thanks for reaching out! We\'ll be in touch soon.',
      id: result.rows[0].id
    });
  } catch (err) {
    console.error('Error creating contact:', err);
    res.status(500).json({ error: 'Failed to save contact information' });
  }
});

module.exports = router;
