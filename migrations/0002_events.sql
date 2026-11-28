-- 0002_events: 站点自有的行为事件表（owner-accounts.md：/api/_site/events 落 D1），
-- 以及联系表单的频控列、用量计数器的唯一约束（upsert 需要）。
CREATE TABLE shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL
);
CREATE INDEX idx_events_occurred ON shipsite_events (occurred_at);
CREATE INDEX idx_events_name ON shipsite_events (name, occurred_at);
ALTER TABLE shipsite_contact_messages ADD COLUMN ip_hash TEXT;
CREATE UNIQUE INDEX idx_usage_user_month ON usage_counters (user_id, month);
CREATE UNIQUE INDEX idx_usage_visitor_month ON usage_counters (visitor_id, month);
