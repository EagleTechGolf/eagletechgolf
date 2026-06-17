module.exports = {
  async up(pool) {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS subscribers (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        name VARCHAR(255),
        source VARCHAR(100) DEFAULT 'landing_page',
        subscribed_at TIMESTAMP DEFAULT NOW(),
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_subscribers_email ON subscribers(email);
      CREATE INDEX IF NOT EXISTS idx_subscribers_source ON subscribers(source);
      CREATE INDEX IF NOT EXISTS idx_subscribers_subscribed_at ON subscribers(subscribed_at DESC);
    `);
    console.log('✓ Created subscribers table');
  },

  async down(pool) {
    await pool.query('DROP TABLE IF EXISTS subscribers CASCADE;');
    console.log('✓ Dropped subscribers table');
  }
};
