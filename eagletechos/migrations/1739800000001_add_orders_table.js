exports.up = async (pool) => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      customer_email VARCHAR(255) NOT NULL,
      customer_name VARCHAR(255),
      items JSONB NOT NULL,
      total_cents INTEGER NOT NULL,
      stripe_session_id VARCHAR(255),
      stripe_payment_intent_id VARCHAR(255),
      status VARCHAR(50) DEFAULT 'pending',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_orders_session ON orders(stripe_session_id);
    CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(customer_email);
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
  `);
};

exports.down = async (pool) => {
  await pool.query(`DROP TABLE IF EXISTS orders CASCADE;`);
};
