module.exports = {
  async up(pool) {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS discount_codes (
        id SERIAL PRIMARY KEY,
        code VARCHAR(50) NOT NULL UNIQUE,
        type VARCHAR(20) NOT NULL DEFAULT 'percentage',
        value INTEGER NOT NULL,
        min_order_cents INTEGER DEFAULT 0,
        max_uses INTEGER,
        used_count INTEGER DEFAULT 0,
        active BOOLEAN DEFAULT TRUE,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_discount_codes_code ON discount_codes(code);
      CREATE INDEX IF NOT EXISTS idx_discount_codes_active ON discount_codes(active);
      CREATE INDEX IF NOT EXISTS idx_discount_codes_expires_at ON discount_codes(expires_at);
    `);
    console.log('✓ Created discount_codes table');
  },

  async down(pool) {
    await pool.query('DROP TABLE IF EXISTS discount_codes CASCADE;');
    console.log('✓ Dropped discount_codes table');
  }
};
