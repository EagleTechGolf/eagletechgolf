exports.up = async (pool) => {
  await pool.query(`
    INSERT INTO products (name, slug, description, price_usd, details)
    VALUES
      ('Eagle Pro Golf Shirt', 'eagle-pro-shirt', 'Premium moisture-wicking golf shirt with UV protection', 89.99, 'Features: Breathable fabric, UV protection, perfect fit for all seasons'),
      ('Premium Golf Balls Set', 'premium-golf-balls', 'Set of 12 professional-grade golf balls', 59.99, 'High-performance golf balls with optimal distance and spin control'),
      ('Leather Golf Glove', 'leather-golf-glove', 'Professional cabretta leather golf glove', 29.99, 'Genuine leather construction for superior grip and comfort'),
      ('Golf Rangefinder', 'golf-rangefinder', 'Accurate laser rangefinder up to 1000 yards', 199.99, 'Pin-seeking technology, slope-adjusted distance, waterproof design'),
      ('Golf Towel Bundle', 'golf-towel-bundle', 'Set of 3 premium microfiber golf towels', 34.99, 'Soft, absorbent, and designed for quick drying')
    ON CONFLICT (slug) DO NOTHING;
  `);
};

exports.down = async (pool) => {
  await pool.query(`DELETE FROM products WHERE slug IN ('eagle-pro-shirt', 'premium-golf-balls', 'leather-golf-glove', 'golf-rangefinder', 'golf-towel-bundle');`);
};
