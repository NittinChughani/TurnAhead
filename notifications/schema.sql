CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  hospital TEXT NOT NULL,
  ticket TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  expires INTEGER NOT NULL,
  queue_id TEXT,
  near_phase INTEGER NOT NULL DEFAULT -1,
  called_phase INTEGER NOT NULL DEFAULT -1,
  recall_phase INTEGER NOT NULL DEFAULT -1
);
CREATE INDEX IF NOT EXISTS subscriptions_hospital ON subscriptions(hospital,expires);
CREATE INDEX IF NOT EXISTS subscriptions_expiry ON subscriptions(expires);

CREATE INDEX IF NOT EXISTS subscriptions_queue ON subscriptions(hospital,queue_id,expires);
CREATE INDEX IF NOT EXISTS subscriptions_ticket ON subscriptions(hospital,ticket);
CREATE TABLE IF NOT EXISTS notification_read_budget (day TEXT PRIMARY KEY, reserved INTEGER NOT NULL CHECK(reserved>=0));
