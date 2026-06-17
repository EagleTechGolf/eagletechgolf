exports.up = async (pool) => {
  // Clear existing products first (optional - keep if you want history)
  // await pool.query('DELETE FROM products;');

  // Upsert 12 realistic golf products with proper categories and pricing
  await pool.query(`
    INSERT INTO products (name, slug, description, price_cents, price_usd, category, in_stock, featured, image_url, details)
    VALUES
      -- Equipment: Drivers, Irons, Putters
      ('Eagle Pro Driver 2024', 'eagle-pro-driver', 'Professional grade titanium driver with 460cc head', 39900, 399.00, 'equipment', true, true, '/images/driver.jpg', 'Features: Carbon composite face, adjustable loft (8.5-10.5°), stiff flex shaft, premium golf bag included'),
      ('Precision Iron Set 7-PW', 'precision-iron-set', 'Complete 7-piece forged iron set', 79900, 799.00, 'equipment', true, true, '/images/iron-set.jpg', 'Features: Forged steel heads, progressive weighting, matched flex throughout, custom length options'),
      ('Tour Series Putter', 'tour-series-putter', 'Professional tour-grade putter', 22900, 229.00, 'equipment', true, false, '/images/putter.jpg', 'Features: Milled aluminum head, adjustable weighting, soft insert for consistent roll, alignment aid'),

      -- Accessories: Bags, Gloves, Balls
      ('Premium Golf Bag', 'premium-golf-bag', 'Lightweight stand bag with 14 dividers', 24900, 249.00, 'accessories', true, false, '/images/golf-bag.jpg', 'Features: Water-resistant material, ergonomic straps, detachable cooler pocket, legs auto-retract'),
      ('Tour Pro Golf Glove', 'tour-pro-glove', 'Cabretta leather golf glove - Left hand', 3499, 34.99, 'accessories', true, false, '/images/golf-glove.jpg', 'Features: Genuine cabretta leather, reinforced stitching, breathable construction, one size fits most'),
      ('Premium Golf Ball Set', 'premium-golf-ball-set', 'Dozen professional-grade golf balls', 4999, 49.99, 'accessories', true, false, '/images/golf-balls.jpg', 'Features: 3-piece construction, optimal spin control, 70+ yard distance, tournament approved'),

      -- Apparel: Polos, Pants, Outerwear
      ('Eagle Performance Polo', 'eagle-performance-polo', 'Moisture-wicking performance golf polo', 7999, 79.99, 'apparel', true, true, '/images/polo.jpg', 'Features: UPF 50+ sun protection, breathable mesh panels, modern fit, available in 6 colors'),
      ('Tour Golf Pants', 'tour-golf-pants', 'Premium stretch golf pants', 8999, 89.99, 'apparel', true, false, '/images/golf-pants.jpg', 'Features: Flat front, side pockets, articulated knees for swing mobility, water-resistant finish'),
      ('Storm Weather Jacket', 'storm-weather-jacket', 'Lightweight waterproof golf jacket', 12999, 129.99, 'apparel', true, false, '/images/jacket.jpg', 'Features: 100% waterproof shell, breathable membrane, packable into pocket, reflective accents')
    ON CONFLICT (slug) DO UPDATE SET
      price_cents = EXCLUDED.price_cents,
      price_usd = EXCLUDED.price_usd,
      category = EXCLUDED.category,
      in_stock = EXCLUDED.in_stock,
      featured = EXCLUDED.featured,
      details = EXCLUDED.details;
  `);
};

exports.down = async (pool) => {
  await pool.query(`
    DELETE FROM products WHERE slug IN (
      'eagle-pro-driver', 'precision-iron-set', 'tour-series-putter',
      'premium-golf-bag', 'tour-pro-glove', 'premium-golf-ball-set',
      'eagle-performance-polo', 'tour-golf-pants', 'storm-weather-jacket'
    );
  `);
};
