/**
 * Review routes — product reviews, testimonials, admin moderation.
 * Does NOT own: product CRUD, order processing.
 */
const express = require('express');
const pool = require('../db');
const router = express.Router();

// Submit a product review
router.post('/api/products/:id/reviews', async (req, res) => {
  try {
    const idOrSlug = req.params.id;
    const { reviewer_name, reviewer_email, rating, title, body } = req.body;

    // Validation
    if (!reviewer_name || !reviewer_email || !rating || !title || !body) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    if (rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    }

    // Find product by ID or slug
    let productCheck = await pool.query('SELECT id FROM products WHERE id = $1', [isNaN(idOrSlug) ? null : parseInt(idOrSlug)]);
    if (productCheck.rows.length === 0) {
      productCheck = await pool.query('SELECT id FROM products WHERE slug = $1', [idOrSlug]);
    }
    if (productCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const productId = productCheck.rows[0].id;

    const result = await pool.query(
      `INSERT INTO product_reviews (product_id, reviewer_name, reviewer_email, rating, title, body, approved)
       VALUES ($1, $2, $3, $4, $5, $6, false)
       RETURNING *`,
      [productId, reviewer_name, reviewer_email, rating, title, body]
    );

    res.status(201).json({
      success: true,
      message: 'Review submitted! It will appear after moderation.',
      review: result.rows[0]
    });
  } catch (err) {
    console.error('Error submitting review:', err);
    res.status(500).json({ error: 'Failed to submit review' });
  }
});

// Get approved reviews for a product
router.get('/api/products/:id/reviews', async (req, res) => {
  try {
    const idOrSlug = req.params.id;

    // Find product by ID or slug
    let productCheck = await pool.query('SELECT id FROM products WHERE id = $1', [isNaN(idOrSlug) ? null : parseInt(idOrSlug)]);
    if (productCheck.rows.length === 0) {
      productCheck = await pool.query('SELECT id FROM products WHERE slug = $1', [idOrSlug]);
    }
    if (productCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const productId = productCheck.rows[0].id;

    const result = await pool.query(
      `SELECT
        r.*,
        (SELECT COUNT(*) FROM product_reviews WHERE product_id = $1 AND approved = true) as total_reviews,
        (SELECT ROUND(AVG(rating)::numeric, 1) FROM product_reviews WHERE product_id = $1 AND approved = true) as avg_rating
      FROM product_reviews r
      WHERE r.product_id = $1 AND r.approved = true
      ORDER BY r.created_at DESC`,
      [productId]
    );

    res.json({
      reviews: result.rows,
      total_reviews: result.rows.length > 0 ? result.rows[0].total_reviews : 0,
      avg_rating: result.rows.length > 0 ? parseFloat(result.rows[0].avg_rating) : null
    });
  } catch (err) {
    console.error('Error fetching reviews:', err);
    res.status(500).json({ error: 'Failed to fetch reviews' });
  }
});

// Get homepage testimonials (top-rated reviews)
router.get('/api/homepage/testimonials', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        r.rating,
        r.title,
        r.body,
        r.reviewer_name,
        p.name as product_name,
        p.slug as product_slug
      FROM product_reviews r
      JOIN products p ON r.product_id = p.id
      WHERE r.approved = true AND r.rating >= 4
      ORDER BY r.rating DESC, r.created_at DESC
      LIMIT 3`
    );

    // Get overall stats
    const statsResult = await pool.query(
      `SELECT
        ROUND(AVG(rating)::numeric, 1) as avg_rating,
        COUNT(*) as total_reviews
      FROM product_reviews
      WHERE approved = true`
    );

    res.json({
      testimonials: result.rows,
      avg_rating: statsResult.rows[0]?.avg_rating || 0,
      total_reviews: statsResult.rows[0]?.total_reviews || 0
    });
  } catch (err) {
    console.error('Error fetching testimonials:', err);
    res.status(500).json({ error: 'Failed to fetch testimonials' });
  }
});

// Get all reviews for admin (including unapproved)
router.get('/api/admin/reviews', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.*, p.name as product_name, p.slug as product_slug
       FROM product_reviews r
       JOIN products p ON r.product_id = p.id
       ORDER BY r.approved ASC, r.created_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching reviews:', err);
    res.status(500).json({ error: 'Failed to fetch reviews' });
  }
});

// Approve/reject a review
router.put('/api/admin/reviews/:id/approve', async (req, res) => {
  try {
    const { id } = req.params;
    const { approved } = req.body;

    const result = await pool.query(
      `UPDATE product_reviews SET approved = $1 WHERE id = $2 RETURNING *`,
      [approved, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Review not found' });
    }

    res.json({ success: true, review: result.rows[0] });
  } catch (err) {
    console.error('Error updating review:', err);
    res.status(500).json({ error: 'Failed to update review' });
  }
});

// Delete a review
router.delete('/api/admin/reviews/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `DELETE FROM product_reviews WHERE id = $1 RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Review not found' });
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting review:', err);
    res.status(500).json({ error: 'Failed to delete review' });
  }
});

module.exports = router;
