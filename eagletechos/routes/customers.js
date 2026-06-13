/**
 * Customer routes — CRUD, search, stats.
 * Does NOT own: booking creation, payment processing.
 */

const express = require('express');
const pool = require('../db');

const router = express.Router();

// Get all customers (with search and filter)
router.get('/api/customers', async (req, res) => {
  try {
    const { search, membershipTier, sortBy = 'name' } = req.query;

    let query = 'SELECT * FROM customers WHERE 1=1';
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      query += ` AND (name ILIKE $${params.length} OR email ILIKE $${params.length} OR phone ILIKE $${params.length})`;
    }

    if (membershipTier) {
      params.push(membershipTier);
      query += ` AND membership_tier = $${params.length}`;
    }

    // Sort options
    const sortMap = {
      'name': 'name ASC',
      'visits': 'total_visits DESC',
      'spent': 'total_spent_cents DESC',
      'recent': 'last_visit_at DESC NULLS LAST'
    };
    query += ` ORDER BY ${sortMap[sortBy] || 'name ASC'}`;

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching customers:', err);
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
});

// Get customer stats for dashboard (MUST come before :id route)
router.get('/api/customers/stats', async (req, res) => {
  try {
    // Total customers
    const totalResult = await pool.query('SELECT COUNT(*) as total FROM customers');

    // Active members by tier (visited in last 30 days)
    const tierResult = await pool.query(`
      SELECT
        membership_tier,
        COUNT(*) as count
      FROM customers
      WHERE last_visit_at > NOW() - INTERVAL '30 days'
      GROUP BY membership_tier
      ORDER BY membership_tier
    `);

    // New customers this month
    const newThisMonth = await pool.query(`
      SELECT COUNT(*) as count
      FROM customers
      WHERE created_at >= DATE_TRUNC('month', NOW())
    `);

    res.json({
      totalCustomers: parseInt(totalResult.rows[0].total),
      activeByTier: tierResult.rows.reduce((acc, row) => {
        acc[row.membership_tier] = parseInt(row.count);
        return acc;
      }, {}),
      newThisMonth: parseInt(newThisMonth.rows[0].count)
    });
  } catch (err) {
    console.error('Error fetching customer stats:', err);
    res.status(500).json({ error: 'Failed to fetch customer stats' });
  }
});

// Get customer by ID with booking history
router.get('/api/customers/:id', async (req, res) => {
  try {
    const customerResult = await pool.query(
      'SELECT * FROM customers WHERE id = $1',
      [req.params.id]
    );

    if (customerResult.rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const bookingsResult = await pool.query(
      `SELECT * FROM bookings
       WHERE customer_id = $1
       ORDER BY start_time DESC`,
      [req.params.id]
    );

    res.json({
      ...customerResult.rows[0],
      bookings: bookingsResult.rows
    });
  } catch (err) {
    console.error('Error fetching customer:', err);
    res.status(500).json({ error: 'Failed to fetch customer' });
  }
});

// Create new customer
router.post('/api/customers', async (req, res) => {
  try {
    const { name, email, phone, membershipTier = 'standard', notes } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }

    const result = await pool.query(
      `INSERT INTO customers (name, email, phone, membership_tier, notes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [name, email || null, phone || null, membershipTier, notes || '']
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creating customer:', err);
    res.status(500).json({ error: 'Failed to create customer' });
  }
});

// Update customer
router.put('/api/customers/:id', async (req, res) => {
  try {
    const { name, email, phone, membershipTier, notes } = req.body;

    const result = await pool.query(
      `UPDATE customers
       SET name = COALESCE($1, name),
           email = COALESCE($2, email),
           phone = COALESCE($3, phone),
           membership_tier = COALESCE($4, membership_tier),
           notes = COALESCE($5, notes),
           updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [name, email, phone, membershipTier, notes, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating customer:', err);
    res.status(500).json({ error: 'Failed to update customer' });
  }
});

// Delete customer
router.delete('/api/customers/:id', async (req, res) => {
  try {
    // Check if customer has bookings
    const bookingsCheck = await pool.query(
      'SELECT COUNT(*) as count FROM bookings WHERE customer_id = $1',
      [req.params.id]
    );

    if (parseInt(bookingsCheck.rows[0].count) > 0) {
      return res.status(400).json({
        error: 'Cannot delete customer with existing bookings',
        bookingCount: bookingsCheck.rows[0].count
      });
    }

    const result = await pool.query(
      'DELETE FROM customers WHERE id = $1 RETURNING *',
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json({ success: true, message: 'Customer deleted' });
  } catch (err) {
    console.error('Error deleting customer:', err);
    res.status(500).json({ error: 'Failed to delete customer' });
  }
});

module.exports = router;
