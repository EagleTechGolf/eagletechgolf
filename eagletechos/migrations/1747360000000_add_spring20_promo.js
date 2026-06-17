module.exports = {
  name: '1747360000000_add_spring20_promo',
  async up(client) {
    await client.query(`
      INSERT INTO discount_codes (code, type, value, min_order_cents, max_uses, expires_at, active)
      VALUES ('SPRING20', 'percentage', 20, 0, NULL, '2026-05-31 23:59:59', TRUE)
      ON CONFLICT (code) DO NOTHING;
    `);
    console.log('✓ Seeded SPRING20 discount code (20% off, expires May 31)');
  },

  async down(client) {
    await client.query('DELETE FROM discount_codes WHERE code = $1', ['SPRING20']);
    console.log('✓ Removed SPRING20 discount code');
  }
};