exports.name = 'add_recovery_email_sent_at';

exports.up = async (client) => {
  await client.query(`
    ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS recovery_email_sent_at TIMESTAMPTZ
  `);
};

exports.down = async (client) => {
  await client.query(`
    ALTER TABLE orders
    DROP COLUMN IF EXISTS recovery_email_sent_at
  `);
};
