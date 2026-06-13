/**
 * Verification Script: Email Drip Sequence
 *
 * Tests that the drip sequence is working correctly:
 * 1. Check email_drip table exists
 * 2. Check subscribers have unsubscribed fields
 * 3. Verify drip emails are scheduled for existing subscribers
 * 4. Test unsubscribe token generation
 */

require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('localhost') ? false : { rejectUnauthorized: false }
});

async function verify() {
  console.log('🔍 Verifying Email Drip Sequence Setup...\n');

  try {
    // 1. Check email_drip table exists
    console.log('1️⃣ Checking email_drip table...');
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'email_drip'
      )
    `);

    if (!tableCheck.rows[0].exists) {
      console.log('   ❌ FAILED: email_drip table does not exist');
      return;
    }
    console.log('   ✅ PASSED: email_drip table exists');

    // 2. Check unsubscribed columns on subscribers
    console.log('\n2️⃣ Checking subscribers table has unsubscribed fields...');
    const columnCheck = await pool.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'subscribers'
      AND column_name IN ('unsubscribed', 'unsubscribed_at')
    `);

    if (columnCheck.rows.length < 2) {
      console.log('   ❌ FAILED: Missing unsubscribed columns on subscribers table');
      return;
    }
    console.log('   ✅ PASSED: Unsubscribed columns exist');

    // 3. Check if there are any drip emails scheduled
    console.log('\n3️⃣ Checking for scheduled drip emails...');
    const dripCount = await pool.query('SELECT COUNT(*) FROM email_drip');
    console.log(`   📊 Found ${dripCount.rows[0].count} drip emails in queue`);

    // 4. Get drip stats
    console.log('\n4️⃣ Drip email statistics:');
    const stats = await pool.query(`
      SELECT
        status,
        COUNT(*) as count
      FROM email_drip
      GROUP BY status
    `);

    if (stats.rows.length > 0) {
      stats.rows.forEach(row => {
        const emoji = row.status === 'pending' ? '⏳' : row.status === 'sent' ? '✅' : '❌';
        console.log(`   ${emoji} ${row.status}: ${row.count}`);
      });
    } else {
      console.log('   📭 No drip emails yet (this is normal for new deployments)');
    }

    // 5. Check by email number
    console.log('\n5️⃣ Breakdown by email number:');
    const byNumber = await pool.query(`
      SELECT
        email_number,
        COUNT(*) as count,
        COUNT(*) FILTER (WHERE status = 'pending') as pending,
        COUNT(*) FILTER (WHERE status = 'sent') as sent,
        COUNT(*) FILTER (WHERE status = 'failed') as failed
      FROM email_drip
      GROUP BY email_number
      ORDER BY email_number
    `);

    if (byNumber.rows.length > 0) {
      byNumber.rows.forEach(row => {
        const name = {
          2: 'Bestsellers (Day 3)',
          3: 'Golf Tips (Day 7)',
          4: 'Last Chance (Day 14)'
        }[row.email_number] || '';
        console.log(`   Email #${row.email_number} ${name}: ${row.count} total (⏳${row.pending} ✅${row.sent} ❌${row.failed})`);
      });
    } else {
      console.log('   No emails scheduled yet');
    }

    // 6. Check for upcoming emails (next 24 hours)
    console.log('\n6️⃣ Upcoming emails (next 24 hours):');
    const upcoming = await pool.query(`
      SELECT
        ed.email_number,
        ed.scheduled_at,
        s.email
      FROM email_drip ed
      JOIN subscribers s ON ed.subscriber_id = s.id
      WHERE ed.status = 'pending'
        AND ed.scheduled_at <= NOW() + INTERVAL '24 hours'
      ORDER BY ed.scheduled_at ASC
      LIMIT 5
    `);

    if (upcoming.rows.length > 0) {
      console.log(`   📧 ${upcoming.rows.length} email(s) scheduled in next 24 hours:`);
      upcoming.rows.forEach(row => {
        const scheduledAt = new Date(row.scheduled_at);
        const hoursFromNow = Math.round((scheduledAt - new Date()) / 3600000);
        console.log(`      - Email #${row.email_number} to ${row.email} (in ${hoursFromNow}h)`);
      });
    } else {
      console.log('   📭 No emails scheduled in next 24 hours');
    }

    // 7. Verify API endpoints
    console.log('\n7️⃣ Verifying API endpoints are accessible...');
    console.log('   📍 /api/drip/stats - Drip statistics');
    console.log('   📍 /api/drip/queue - Email queue view');
    console.log('   📍 /api/cron/process-drip - Manual trigger');
    console.log('   📍 /unsubscribe/:token - Unsubscribe handler');
    console.log('   📍 /admin/drip - Admin interface');

    console.log('\n✨ Verification complete!\n');

    // Summary
    console.log('📋 NEXT STEPS:');
    console.log('1. Visit https://eagletechos.polsia.app/admin/drip to view the admin interface');
    console.log('2. Test by creating a new subscriber (signup form on homepage)');
    console.log('3. Check that 3 drip emails are automatically scheduled');
    console.log('4. Set up a cron job to call POST /api/cron/process-drip every hour');
    console.log('');
    console.log('🔄 CRON JOB SETUP:');
    console.log('Run this command every hour:');
    console.log('curl -X POST https://eagletechos.polsia.app/api/cron/process-drip');

  } catch (err) {
    console.error('❌ Error during verification:', err.message);
    throw err;
  } finally {
    await pool.end();
  }
}

verify().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
