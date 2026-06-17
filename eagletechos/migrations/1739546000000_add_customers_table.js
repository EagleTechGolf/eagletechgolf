module.exports = {
  name: 'add_customers_table',
  up: async (client) => {
    // Customers table for CRM
    await client.query(`
      CREATE TABLE IF NOT EXISTS customers (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255),
        phone VARCHAR(50),
        membership_tier VARCHAR(50) DEFAULT 'standard',
        notes TEXT,
        total_visits INT DEFAULT 0,
        total_spent_cents INT DEFAULT 0,
        last_visit_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // Unique index on email (for lookups)
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS customers_email_unique_idx ON customers (LOWER(email))
    `);

    // Index for membership tier lookups
    await client.query(`
      CREATE INDEX IF NOT EXISTS customers_membership_tier_idx ON customers (membership_tier)
    `);

    // Index for last visit (for active customer queries)
    await client.query(`
      CREATE INDEX IF NOT EXISTS customers_last_visit_idx ON customers (last_visit_at)
    `);

    // Add customer_id foreign key to bookings table
    await client.query(`
      ALTER TABLE bookings ADD COLUMN IF NOT EXISTS customer_id INT REFERENCES customers(id)
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS bookings_customer_id_idx ON bookings (customer_id)
    `);

    // Populate customers from existing bookings
    // Extract unique customer names and link them
    await client.query(`
      WITH unique_customers AS (
        SELECT
          MAX(customer_name) as customer_name,
          MIN(created_at) as first_seen
        FROM bookings
        WHERE customer_name IS NOT NULL
        GROUP BY LOWER(customer_name)
      )
      INSERT INTO customers (name, created_at)
      SELECT customer_name, first_seen
      FROM unique_customers
    `);

    // Link existing bookings to customers
    await client.query(`
      UPDATE bookings b
      SET customer_id = c.id
      FROM customers c
      WHERE LOWER(b.customer_name) = LOWER(c.name)
      AND b.customer_id IS NULL
    `);

    // Update customer stats from bookings
    await client.query(`
      UPDATE customers c
      SET
        total_visits = (
          SELECT COUNT(*)
          FROM bookings
          WHERE customer_id = c.id AND status != 'cancelled'
        ),
        total_spent_cents = (
          SELECT COALESCE(SUM(price_cents), 0)
          FROM bookings
          WHERE customer_id = c.id AND status != 'cancelled'
        ),
        last_visit_at = (
          SELECT MAX(start_time)
          FROM bookings
          WHERE customer_id = c.id AND status != 'cancelled'
        )
    `);
  }
};
