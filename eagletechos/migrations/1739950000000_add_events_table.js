module.exports = {
  name: 'add_events_table',
  up: async (client) => {
    await client.query(`
      CREATE TABLE IF NOT EXISTS events (
        id SERIAL PRIMARY KEY,
        event_type VARCHAR(100) NOT NULL,
        event_data JSONB,
        session_id VARCHAR(255),
        user_email VARCHAR(255),
        page_path VARCHAR(500),
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // Index for event type filtering
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_events_event_type ON events(event_type)
    `);

    // Index for date-based queries
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_events_created_at ON events(created_at DESC)
    `);

    // Index for session tracking
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_events_session_id ON events(session_id)
    `);
  }
};
