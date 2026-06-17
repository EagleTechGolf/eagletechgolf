module.exports = {
  name: 'add_corporate_inquiries_table',
  up: async (client) => {
    await client.query(`
      CREATE TABLE IF NOT EXISTS corporate_inquiries (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        company VARCHAR(255) NOT NULL,
        estimated_quantity VARCHAR(100),
        inquiry_type VARCHAR(50),
        message TEXT,
        status VARCHAR(50) DEFAULT 'new',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS corporate_inquiries_email_idx ON corporate_inquiries (email)
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS corporate_inquiries_status_idx ON corporate_inquiries (status)
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS corporate_inquiries_created_at_idx ON corporate_inquiries (created_at DESC)
    `);

    console.log('corporate_inquiries table created');
  },
  down: async (client) => {
    await client.query(`DROP TABLE IF EXISTS corporate_inquiries CASCADE`);
  }
};