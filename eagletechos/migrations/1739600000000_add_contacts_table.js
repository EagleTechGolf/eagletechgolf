module.exports = {
  name: 'add_contacts_table',
  up: async (client) => {
    await client.query(`
      CREATE TABLE IF NOT EXISTS contacts (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(20),
        interest VARCHAR(100),
        message TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // Index for email lookups
    await client.query(`
      CREATE INDEX IF NOT EXISTS contacts_email_idx ON contacts (email)
    `);

    console.log('contacts table created');
  }
};
