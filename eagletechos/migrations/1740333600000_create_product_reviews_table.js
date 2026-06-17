exports.up = async (pool) => {
  // Create product_reviews table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS product_reviews (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      reviewer_name VARCHAR(255) NOT NULL,
      reviewer_email VARCHAR(255) NOT NULL,
      rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
      title VARCHAR(255) NOT NULL,
      body TEXT NOT NULL,
      verified_purchase BOOLEAN DEFAULT false,
      approved BOOLEAN DEFAULT false,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Create indexes for performance
  await pool.query(`
    CREATE INDEX idx_product_reviews_product_id ON product_reviews(product_id);
    CREATE INDEX idx_product_reviews_approved ON product_reviews(approved);
    CREATE INDEX idx_product_reviews_rating ON product_reviews(rating);
  `);

  console.log('✓ Created product_reviews table with indexes');
};

exports.down = async (pool) => {
  await pool.query(`
    DROP TABLE IF EXISTS product_reviews CASCADE;
  `);
};
