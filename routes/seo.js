/**
 * SEO routes — sitemap.xml and robots.txt generation.
 * Does NOT own: page rendering, product data.
 */
const express = require('express');
const pool = require('../db');
const { BLOG_ARTICLES } = require('./blog');

const router = express.Router();

// Sitemap.xml route
router.get('/sitemap.xml', async (req, res) => {
  try {
    const baseUrl = 'https://eagletechgolf.org';
    const currentDate = new Date().toISOString().split('T')[0];

    // Static pages — /catalog is canonical shop; /shop is legacy alias (lower priority)
    const staticPages = [
      { url: '/', priority: '1.0', changefreq: 'weekly' },
      { url: '/catalog', priority: '0.9', changefreq: 'daily' },
      { url: '/blog', priority: '0.8', changefreq: 'weekly' }
    ];

    // Get all products for product pages
    const productsResult = await pool.query(
      'SELECT slug FROM products WHERE in_stock = true ORDER BY created_at DESC'
    );

    let sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n';
    sitemap += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

    // Add static pages
    staticPages.forEach(page => {
      sitemap += '  <url>\n';
      sitemap += `    <loc>${baseUrl}${page.url}</loc>\n`;
      sitemap += `    <lastmod>${currentDate}</lastmod>\n`;
      sitemap += `    <changefreq>${page.changefreq}</changefreq>\n`;
      sitemap += `    <priority>${page.priority}</priority>\n`;
      sitemap += '  </url>\n';
    });

    // Add blog articles
    BLOG_ARTICLES.forEach(article => {
      sitemap += '  <url>\n';
      sitemap += `    <loc>${baseUrl}/blog/${article.slug}</loc>\n`;
      sitemap += `    <lastmod>${article.publishedDate}</lastmod>\n`;
      sitemap += `    <changefreq>monthly</changefreq>\n`;
      sitemap += `    <priority>0.7</priority>\n`;
      sitemap += '  </url>\n';
    });

    // Add product pages
    productsResult.rows.forEach(product => {
      sitemap += '  <url>\n';
      sitemap += `    <loc>${baseUrl}/product/${product.slug}</loc>\n`;
      sitemap += `    <lastmod>${currentDate}</lastmod>\n`;
      sitemap += `    <changefreq>weekly</changefreq>\n`;
      sitemap += `    <priority>0.8</priority>\n`;
      sitemap += '  </url>\n';
    });

    sitemap += '</urlset>';

    res.header('Content-Type', 'application/xml');
    res.send(sitemap);
  } catch (err) {
    console.error('[sitemap] Generation error:', err);
    res.status(500).send('Error generating sitemap');
  }
});

// Robots.txt route
router.get('/robots.txt', (req, res) => {
  const robotsTxt = `User-agent: *
Allow: /

# Sitemap
Sitemap: https://eagletechgolf.org/sitemap.xml

# Disallow admin pages
User-agent: *
Disallow: /admin/
Disallow: /api/
`;

  res.header('Content-Type', 'text/plain');
  res.send(robotsTxt);
});

module.exports = router;
