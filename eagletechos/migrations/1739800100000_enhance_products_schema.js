exports.up = async (pool) => {
  // Add missing columns if they don't exist
  await pool.query(`
    ALTER TABLE products
    ADD COLUMN IF NOT EXISTS category VARCHAR(50),
    ADD COLUMN IF NOT EXISTS in_stock BOOLEAN DEFAULT true,
    ADD COLUMN IF NOT EXISTS featured BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS price_cents INTEGER;
  `);

  // Migrate price_usd to price_cents (convert to cents)
  await pool.query(`
    UPDATE products
    SET price_cents = FLOOR(price_usd * 100)
    WHERE price_cents IS NULL AND price_usd IS NOT NULL;
  `);

  // Create index on category for filtering
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
  `);

  // Create index on featured for quick lookups
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_products_featured ON products(featured);
  `);
};

exports.down = async (pool) => {
  await pool.query(`
    DROP INDEX IF EXISTS idx_products_featured;
    DROP INDEX IF EXISTS idx_products_category;
    ALTER TABLE products
    DROP COLUMN IF EXISTS featured,
    DROP COLUMN IF EXISTS in_stock,
    DROP COLUMN IF EXISTS category,
    DROP COLUMN IF EXISTS price_cents;
  `);
};
