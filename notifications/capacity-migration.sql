-- Apply once to the pre-capacity schema before deploying the new Worker.
ALTER TABLE subscriptions ADD COLUMN queue_id TEXT;
CREATE INDEX IF NOT EXISTS subscriptions_queue ON subscriptions(hospital,queue_id,expires);
CREATE INDEX IF NOT EXISTS subscriptions_ticket ON subscriptions(hospital,ticket);
CREATE TABLE IF NOT EXISTS notification_read_budget (day TEXT PRIMARY KEY, reserved INTEGER NOT NULL CHECK(reserved>=0));
