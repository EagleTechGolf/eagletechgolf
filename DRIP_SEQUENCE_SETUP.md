# Email Drip Sequence - Setup Guide

## Overview

Automated 3-email follow-up sequence for new subscribers:
- **Email 1**: Welcome email with WELCOME10 code (sent immediately)
- **Email 2 (Day 3)**: "Our Bestsellers" - Top 3 products
- **Email 3 (Day 7)**: "Golf Tips + Gear Guide" - Educational content
- **Email 4 (Day 14)**: "Last Chance" - Discount urgency

## Database Schema

### email_drip table
- `id`: Serial primary key
- `subscriber_id`: Foreign key to subscribers table
- `email_number`: 1-4 (which email in sequence)
- `scheduled_at`: When to send the email
- `sent_at`: When it was actually sent
- `status`: pending/sent/failed
- `error_message`: Error details if failed

### subscribers table (new columns)
- `unsubscribed`: Boolean flag
- `unsubscribed_at`: Timestamp when unsubscribed

## How It Works

### 1. Subscriber Signs Up
When a new subscriber is created via POST /api/subscribers:
1. Welcome email (Email #1) is sent immediately
2. 3 follow-up emails are automatically scheduled:
   - Email #2 → 3 days from now
   - Email #3 → 7 days from now
   - Email #4 → 14 days from now

### 2. Processing Pending Emails
A cron job should call `POST /api/cron/process-drip` every hour.

This endpoint:
- Finds all `email_drip` records with `status = 'pending'` and `scheduled_at <= NOW()`
- Skips unsubscribed users
- Sends the emails via Polsia email proxy
- Updates status to 'sent' or 'failed'
- Processes up to 50 emails per run

### 3. Unsubscribe
Every drip email includes an unsubscribe link with a secure token.

When clicked:
1. Validates token
2. Sets `subscribers.unsubscribed = TRUE`
3. Cancels all pending drip emails for that subscriber
4. Shows confirmation page

## API Endpoints

### GET /api/drip/stats
Returns overall statistics and breakdown by email number.

### GET /api/drip/queue?status=all&limit=100
Returns list of drip emails, filterable by status (pending/sent/failed).

### POST /api/cron/process-drip
Processes all pending emails that are due to be sent.
Call this every hour via cron job.

### GET /unsubscribe/:token
Unsubscribe handler. Shows HTML confirmation page.

### GET /admin/drip
Admin dashboard showing:
- Real-time stats (pending, sent, failed, upcoming)
- Email breakdown by number
- Full queue view with filters
- Manual trigger button

## Cron Job Setup

### Option 1: External Cron Service (Recommended)
Use a service like cron-job.org or EasyCron:
- URL: `https://eagletechos.polsia.app/api/cron/process-drip`
- Method: POST
- Frequency: Every hour
- No authentication needed (endpoint is public)

### Option 2: Server Cron (if you have server access)
Add to crontab:
```bash
0 * * * * curl -X POST https://eagletechos.polsia.app/api/cron/process-drip
```

### Option 3: Manual Trigger (for testing)
Visit https://eagletechos.polsia.app/admin/drip and click "Process Pending Emails Now"

## Testing

### 1. Run verification script
```bash
node verify-drip-sequence.js
```

### 2. Create a test subscriber
```bash
curl -X POST https://eagletechos.polsia.app/api/subscribers \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","source":"test"}'
```

### 3. Check drip emails were scheduled
```bash
curl https://eagletechos.polsia.app/api/drip/queue | jq
```

### 4. Manually process (for testing)
```bash
curl -X POST https://eagletechos.polsia.app/api/cron/process-drip
```

### 5. View admin dashboard
Visit: https://eagletechos.polsia.app/admin/drip

## Email Content

### Email 2: Our Bestsellers (Day 3)
**Subject**: "The gear golfers are talking about"
**Content**: Showcases top 3 products with images and CTAs

### Email 3: Golf Tips + Gear Guide (Day 7)
**Subject**: "Quick tip to improve your game"
**Content**: Golf tip on grip technique + 2 product recommendations

### Email 4: Last Chance (Day 14)
**Subject**: "Your discount is about to expire"
**Content**: Urgency messaging about WELCOME10 expiring

All emails:
- Include unsubscribe link
- Use transactional flag (no rate limits)
- Match brand styling (dark green + gold)
- Have clear CTAs linking to catalog

## Monitoring

### Admin Dashboard
https://eagletechos.polsia.app/admin/drip

Shows:
- Pending, sent, failed counts
- Breakdown by email number
- Queue view (filterable)
- Upcoming sends (next 24h)

### Database Queries

**Check pending emails:**
```sql
SELECT * FROM email_drip WHERE status = 'pending' ORDER BY scheduled_at;
```

**Check failed emails:**
```sql
SELECT * FROM email_drip WHERE status = 'failed' ORDER BY created_at DESC;
```

**Subscriber journey:**
```sql
SELECT
  s.email,
  s.subscribed_at,
  s.unsubscribed,
  ed.email_number,
  ed.status,
  ed.scheduled_at,
  ed.sent_at
FROM subscribers s
LEFT JOIN email_drip ed ON s.id = ed.subscriber_id
WHERE s.email = 'user@example.com'
ORDER BY ed.email_number;
```

## Troubleshooting

### No emails being sent?
1. Check cron job is running
2. Verify emails are scheduled: `SELECT * FROM email_drip WHERE status = 'pending'`
3. Check scheduled_at is in the past
4. Manually trigger: `POST /api/cron/process-drip`

### Emails marked as failed?
Check error_message column: `SELECT * FROM email_drip WHERE status = 'failed'`

Common issues:
- Email proxy rate limit (shouldn't happen with transactional flag)
- Invalid email address
- Network error

### User didn't receive email?
1. Check if they're unsubscribed: `SELECT unsubscribed FROM subscribers WHERE email = '...'`
2. Check drip status: `SELECT * FROM email_drip WHERE subscriber_id = ...`
3. Check spam folder

## Rate Limits

All drip emails use `transactional: true` flag, which bypasses the 2/day cold outreach limit.

Drip emails are sent to registered subscribers who opted in, so they qualify as transactional.

## Security

### Unsubscribe Tokens
- Generated using HMAC-SHA256
- Includes subscriber ID, timestamp, and hash
- Signed with POLSIA_API_KEY
- Cannot be forged without access to API key
- No expiration (tokens work indefinitely)

### Public Endpoints
- `/api/cron/process-drip` is intentionally public (for cron services)
- No sensitive data exposed
- Rate limit: processes max 50 emails per call

## Next Steps

1. ✅ Deploy the code (done)
2. 🔄 Set up hourly cron job to call /api/cron/process-drip
3. 📊 Monitor admin dashboard for first few days
4. 📈 Track open rates and conversions (future enhancement)
5. 🎨 A/B test subject lines and content (future enhancement)
