module.exports = {
  name: 'add_product_id_to_events',
  up: async (client) => {
    await client.query(`
      ALTER TABLE events
      ADD COLUMN IF NOT EXISTS product_id INTEGER
    `);

    // Index for product_id lookups
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_events_product_id ON events(product_id)
    `);
  }
};