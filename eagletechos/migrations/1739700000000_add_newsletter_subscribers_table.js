module.exports = {
  async up(pool) {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS newsletter_subscribers (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        source VARCHAR(100) DEFAULT 'landing_page',
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      CREATE INDEX idx_newsletter_subscribers_email ON newsletter_subscribers(email);
      CREATE INDEX idx_newsletter_subscribers_is_active ON newsletter_subscribers(is_active);
    `);
    console.log('✓ Created newsletter_subscribers table');
  },

  async down(pool) {
    await pool.query('DROP TABLE IF EXISTS newsletter_subscribers CASCADE;');
    console.log('✓ Dropped newsletter_subscribers table');
  }
};
