/**
 * Product routes — catalog, featured, related, admin CRUD.
 * Does NOT own: reviews, orders, product detail page rendering.
 */

const express = require('express');
const crypto = require('crypto');
const pool = require('../db');
const { trackEvent } = require('../db/tracking');

const router = express.Router();

// Get all products
router.get('/api/products', async (req, res) => {
  try {
    const { category } = req.query;
    let query = 'SELECT id, name, slug, description, price_cents, category, in_stock, featured, image_url, details FROM products WHERE in_stock = true';
    const params = [];

    if (category) {
      query += ' AND category = $1';
      params.push(category);
    }

    query += ' ORDER BY featured DESC, created_at DESC';
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching products:', err);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// Get featured products for homepage
router.get('/api/products/featured', async (req, res) => {
  try {
    // Get 4 featured products (or top-rated if no featured)
    const result = await pool.query(`
      SELECT p.id, p.name, p.slug, p.description, p.price_cents, p.category,
             p.in_stock, p.featured, p.image_url,
             COALESCE(AVG(r.rating), 0) as avg_rating,
             COUNT(r.id) as review_count
      FROM products p
      LEFT JOIN product_reviews r ON p.id = r.product_id AND r.approved = true
      WHERE p.in_stock = true
      GROUP BY p.id
      ORDER BY p.featured DESC, avg_rating DESC, review_count DESC
      LIMIT 4
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching featured products:', err);
    res.status(500).json({ error: 'Failed to fetch featured products' });
  }
});

// Get related products by category
router.get('/api/products/:id/related', async (req, res) => {
  try {
    const { id } = req.params;

    // Get the current product to find its category
    let productResult = await pool.query('SELECT id, category FROM products WHERE id = $1', [isNaN(id) ? null : parseInt(id)]);

    if (productResult.rows.length === 0) {
      productResult = await pool.query('SELECT id, category FROM products WHERE slug = $1', [id]);
    }

    if (productResult.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const currentProduct = productResult.rows[0];

    // Get 3 related products from the same category (excluding current product)
    const result = await pool.query(`
      SELECT p.id, p.name, p.slug, p.price_cents, p.image_url,
             COALESCE(AVG(r.rating), 0) as avg_rating,
             COUNT(r.id) as review_count
      FROM products p
      LEFT JOIN product_reviews r ON p.id = r.product_id AND r.approved = true
      WHERE p.category = $1 AND p.id != $2 AND p.in_stock = true
      GROUP BY p.id
      ORDER BY avg_rating DESC, review_count DESC
      LIMIT 3
    `, [currentProduct.category, currentProduct.id]);

    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching related products:', err);
    res.status(500).json({ error: 'Failed to fetch related products' });
  }
});

// Get single product by ID or slug
router.get('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    // Try to find by ID first, then by slug
    let result = await pool.query('SELECT * FROM products WHERE id = $1', [isNaN(id) ? null : parseInt(id)]);

    if (result.rows.length === 0) {
      result = await pool.query('SELECT * FROM products WHERE slug = $1', [id]);
    }

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const product = result.rows[0];

    // Track product view event
    const ip = req.ip || req.connection.remoteAddress || '';
    const userAgent = req.headers['user-agent'] || '';
    const sessionId = crypto.createHash('md5').update(ip + userAgent).digest('hex');

    trackEvent('product_view', {
      sessionId,
      pagePath: req.path,
      metadata: {
        product_id: product.id,
        product_name: product.name,
        product_slug: product.slug,
        category: product.category,
        price_cents: product.price_cents
      }
    }).catch(err => console.error('Product view tracking failed:', err.message));

    res.json(product);
  } catch (err) {
    console.error('Error fetching product:', err);
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

// ========== ADMIN PRODUCTS API ==========

// Create a new product
router.post('/api/admin/products', async (req, res) => {
  try {
    const { name, slug, description, price_cents, category, in_stock, featured, image_url, details } = req.body;

    if (!name || !slug || !price_cents || !category) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const result = await pool.query(
      `INSERT INTO products (name, slug, description, price_cents, category, in_stock, featured, image_url, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [name, slug, description, price_cents, category, in_stock !== false, featured !== false, image_url, details]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creating product:', err);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

// Update a product
router.put('/api/admin/products/:id', async (req, res) => {
  try {
    const { name, description, price_cents, category, in_stock, featured, image_url, details } = req.body;
    const { id } = req.params;

    const result = await pool.query(
      `UPDATE products
       SET name = COALESCE($1, name),
           description = COALESCE($2, description),
           price_cents = COALESCE($3, price_cents),
           category = COALESCE($4, category),
           in_stock = COALESCE($5, in_stock),
           featured = COALESCE($6, featured),
           image_url = COALESCE($7, image_url),
           details = COALESCE($8, details),
           updated_at = NOW()
       WHERE id = $9
       RETURNING *`,
      [name, description, price_cents, category, in_stock, featured, image_url, details, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating product:', err);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

// Delete a product
router.delete('/api/admin/products/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `DELETE FROM products WHERE id = $1 RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json({ success: true, product: result.rows[0] });
  } catch (err) {
    console.error('Error deleting product:', err);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

// Get all products for admin (including out-of-stock)
router.get('/api/admin/products', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM products ORDER BY featured DESC, created_at DESC'
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching products:', err);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

module.exports = router;
