module.exports = {
  name: 'add_page_views_table',
  up: async (client) => {
    await client.query(`
      CREATE TABLE IF NOT EXISTS page_views (
        id SERIAL PRIMARY KEY,
        path VARCHAR(500) NOT NULL,
        referrer TEXT,
        user_agent TEXT,
        ip_hash VARCHAR(64),
        session_id VARCHAR(255),
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // Index for fast lookups by path
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_page_views_path ON page_views(path)
    `);

    // Index for date-based queries
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_page_views_created_at ON page_views(created_at DESC)
    `);

    // Index for session tracking
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_page_views_session_id ON page_views(session_id)
    `);
  }
};
