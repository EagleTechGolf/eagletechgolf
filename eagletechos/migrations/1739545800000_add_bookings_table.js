module.exports = {
  name: 'add_bookings_table',
  up: async (client) => {
    // Bookings table for golf bay reservations
    await client.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id SERIAL PRIMARY KEY,
        customer_name VARCHAR(255) NOT NULL,
        bay_number INT NOT NULL,
        start_time TIMESTAMPTZ NOT NULL,
        end_time TIMESTAMPTZ NOT NULL,
        price_cents INT DEFAULT 0,
        notes TEXT,
        status VARCHAR(50) DEFAULT 'confirmed',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // Index for fast lookups by date range
    await client.query(`
      CREATE INDEX IF NOT EXISTS bookings_start_time_idx ON bookings (start_time)
    `);

    // Index for fast lookups by bay
    await client.query(`
      CREATE INDEX IF NOT EXISTS bookings_bay_number_idx ON bookings (bay_number)
    `);

    // Index for status lookups
    await client.query(`
      CREATE INDEX IF NOT EXISTS bookings_status_idx ON bookings (status)
    `);
  }
};
