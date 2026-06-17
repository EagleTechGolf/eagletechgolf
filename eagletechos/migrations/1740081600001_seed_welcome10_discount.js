module.exports = {
  async up(pool) {
    // Seed WELCOME10 discount code
    await pool.query(`
      INSERT INTO discount_codes (code, type, value, min_order_cents, max_uses, active)
      VALUES ('WELCOME10', 'percentage', 10, 0, NULL, TRUE)
      ON CONFLICT (code) DO NOTHING;
    `);
    console.log('✓ Seeded WELCOME10 discount code (10% off, unlimited uses)');
  },

  async down(pool) {
    await pool.query('DELETE FROM discount_codes WHERE code = $1', ['WELCOME10']);
    console.log('✓ Removed WELCOME10 discount code');
  }
};
