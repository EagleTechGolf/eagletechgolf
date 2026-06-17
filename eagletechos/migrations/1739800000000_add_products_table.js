exports.up = async (pool) => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      slug VARCHAR(255) UNIQUE NOT NULL,
      description TEXT,
      price_usd DECIMAL(10, 2) NOT NULL,
      image_url VARCHAR(500),
      details TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_products_slug ON products(slug);
  `);
};

exports.down = async (pool) => {
  await pool.query(`DROP TABLE IF EXISTS products CASCADE;`);
};
