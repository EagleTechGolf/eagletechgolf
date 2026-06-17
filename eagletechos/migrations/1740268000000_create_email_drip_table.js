module.exports = {
  name: 'create_email_drip_table',
  async up(client) {
    await client.query(`
      CREATE TABLE IF NOT EXISTS email_drip (
        id SERIAL PRIMARY KEY,
        subscriber_id INTEGER NOT NULL REFERENCES subscribers(id) ON DELETE CASCADE,
        email_number INTEGER NOT NULL CHECK (email_number >= 1 AND email_number <= 4),
        scheduled_at TIMESTAMPTZ NOT NULL,
        sent_at TIMESTAMPTZ,
        status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
        error_message TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      -- Index for finding pending emails to send
      CREATE INDEX IF NOT EXISTS idx_email_drip_status_scheduled
        ON email_drip(status, scheduled_at)
        WHERE status = 'pending';

      -- Index for subscriber journey lookups
      CREATE INDEX IF NOT EXISTS idx_email_drip_subscriber
        ON email_drip(subscriber_id, email_number);

      -- Add unsubscribed flag to subscribers table
      ALTER TABLE subscribers ADD COLUMN IF NOT EXISTS unsubscribed BOOLEAN DEFAULT FALSE;
      ALTER TABLE subscribers ADD COLUMN IF NOT EXISTS unsubscribed_at TIMESTAMPTZ;

      CREATE INDEX IF NOT EXISTS idx_subscribers_unsubscribed
        ON subscribers(unsubscribed)
        WHERE unsubscribed = TRUE;
    `);
    console.log('✓ Created email_drip table and added unsubscribe fields');
  },

  async down(client) {
    await client.query(`
      DROP TABLE IF EXISTS email_drip CASCADE;
      ALTER TABLE subscribers DROP COLUMN IF EXISTS unsubscribed;
      ALTER TABLE subscribers DROP COLUMN IF EXISTS unsubscribed_at;
    `);
    console.log('✓ Dropped email_drip table and unsubscribe fields');
  }
};
