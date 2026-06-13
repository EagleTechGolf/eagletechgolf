/**
 * Booking routes — bay booking CRUD and revenue summary.
 * Does NOT own: customer CRUD, payment processing.
 */

const express = require('express');
const pool = require('../db');

const router = express.Router();

// Get all bookings (with optional date range filter)
router.get('/api/bookings', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    let query = 'SELECT * FROM bookings WHERE status != $1 ORDER BY start_time ASC';
    let params = ['cancelled'];

    if (startDate && endDate) {
      query = 'SELECT * FROM bookings WHERE status != $1 AND start_time >= $2 AND start_time < $3 ORDER BY start_time ASC';
      params = ['cancelled', startDate, endDate];
    }

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching bookings:', err);
    res.status(500).json({ error: 'Failed to fetch bookings' });
  }
});

// Get booking by ID
router.get('/api/bookings/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM bookings WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error fetching booking:', err);
    res.status(500).json({ error: 'Failed to fetch booking' });
  }
});

// Create new booking
router.post('/api/bookings', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { customerName, bayNumber, startTime, endTime, priceCents, notes, customerEmail, customerPhone } = req.body;

    if (!customerName || !bayNumber || !startTime || !endTime) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Find or create customer
    let customerId;
    const existingCustomer = await client.query(
      'SELECT id FROM customers WHERE LOWER(name) = LOWER($1)',
      [customerName]
    );

    if (existingCustomer.rows.length > 0) {
      customerId = existingCustomer.rows[0].id;
    } else {
      // Create new customer
      const newCustomer = await client.query(
        `INSERT INTO customers (name, email, phone)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [customerName, customerEmail || null, customerPhone || null]
      );
      customerId = newCustomer.rows[0].id;
    }

    // Create booking
    const bookingResult = await client.query(
      `INSERT INTO bookings (customer_name, customer_id, bay_number, start_time, end_time, price_cents, notes, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'confirmed')
       RETURNING *`,
      [customerName, customerId, bayNumber, startTime, endTime, priceCents || 0, notes || '']
    );

    // Update customer stats
    await client.query(
      `UPDATE customers
       SET total_visits = (SELECT COUNT(*) FROM bookings WHERE customer_id = $1 AND status != 'cancelled'),
           total_spent_cents = (SELECT COALESCE(SUM(price_cents), 0) FROM bookings WHERE customer_id = $1 AND status != 'cancelled'),
           last_visit_at = (SELECT MAX(start_time) FROM bookings WHERE customer_id = $1 AND status != 'cancelled'),
           updated_at = NOW()
       WHERE id = $1`,
      [customerId]
    );

    await client.query('COMMIT');
    res.status(201).json(bookingResult.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error creating booking:', err);
    res.status(500).json({ error: 'Failed to create booking' });
  } finally {
    client.release();
  }
});

// Update booking
router.put('/api/bookings/:id', async (req, res) => {
  try {
    const { customerName, bayNumber, startTime, endTime, priceCents, notes, status } = req.body;

    const result = await pool.query(
      `UPDATE bookings
       SET customer_name = COALESCE($1, customer_name),
           bay_number = COALESCE($2, bay_number),
           start_time = COALESCE($3, start_time),
           end_time = COALESCE($4, end_time),
           price_cents = COALESCE($5, price_cents),
           notes = COALESCE($6, notes),
           status = COALESCE($7, status),
           updated_at = NOW()
       WHERE id = $8
       RETURNING *`,
      [customerName, bayNumber, startTime, endTime, priceCents, notes, status, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating booking:', err);
    res.status(500).json({ error: 'Failed to update booking' });
  }
});

// Cancel booking (soft delete)
router.delete('/api/bookings/:id', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const result = await client.query(
      `UPDATE bookings SET status = 'cancelled', updated_at = NOW() WHERE id = $1 RETURNING *`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Booking not found' });
    }

    const booking = result.rows[0];

    // Update customer stats if linked
    if (booking.customer_id) {
      await client.query(
        `UPDATE customers
         SET total_visits = (SELECT COUNT(*) FROM bookings WHERE customer_id = $1 AND status != 'cancelled'),
             total_spent_cents = (SELECT COALESCE(SUM(price_cents), 0) FROM bookings WHERE customer_id = $1 AND status != 'cancelled'),
             last_visit_at = (SELECT MAX(start_time) FROM bookings WHERE customer_id = $1 AND status != 'cancelled'),
             updated_at = NOW()
         WHERE id = $1`,
        [booking.customer_id]
      );
    }

    await client.query('COMMIT');
    res.json({ success: true, message: 'Booking cancelled' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error cancelling booking:', err);
    res.status(500).json({ error: 'Failed to cancel booking' });
  } finally {
    client.release();
  }
});

// Get revenue summary (daily and weekly totals)
router.get('/api/revenue/summary', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({ error: 'startDate and endDate required' });
    }

    // Daily revenue
    const dailyResult = await pool.query(
      `SELECT
         DATE(start_time) as date,
         COUNT(*) as booking_count,
         SUM(price_cents) as total_cents,
         AVG(price_cents) as avg_price_cents
       FROM bookings
       WHERE status != 'cancelled' AND start_time >= $1 AND start_time < $2
       GROUP BY DATE(start_time)
       ORDER BY date ASC`,
      [startDate, endDate]
    );

    // Weekly revenue
    const weeklyResult = await pool.query(
      `SELECT
         DATE_TRUNC('week', start_time) as week_start,
         COUNT(*) as booking_count,
         SUM(price_cents) as total_cents,
         AVG(price_cents) as avg_price_cents
       FROM bookings
       WHERE status != 'cancelled' AND start_time >= $1 AND start_time < $2
       GROUP BY DATE_TRUNC('week', start_time)
       ORDER BY week_start ASC`,
      [startDate, endDate]
    );

    res.json({
      daily: dailyResult.rows,
      weekly: weeklyResult.rows
    });
  } catch (err) {
    console.error('Error fetching revenue:', err);
    res.status(500).json({ error: 'Failed to fetch revenue data' });
  }
});

module.exports = router;
