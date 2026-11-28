-- 0001_init: 六张表（backend-contract.md 迁移 #1，原样落地）
CREATE TABLE sessions (user_id TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE plans (plan_id TEXT PRIMARY KEY, price_first_month_usd REAL NOT NULL, price_monthly_usd REAL NOT NULL, monthly_reports INTEGER NOT NULL);
INSERT INTO plans VALUES ('member',4.9,8.9,60);
CREATE TABLE orders (order_id TEXT PRIMARY KEY, user_id TEXT NOT NULL, plan_id TEXT NOT NULL, amount_usd REAL NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE usage_counters (visitor_id TEXT, user_id TEXT, month TEXT NOT NULL, reports_used INTEGER NOT NULL DEFAULT 0);
CREATE INDEX idx_usage_user ON usage_counters (user_id, month);
CREATE INDEX idx_usage_visitor ON usage_counters (visitor_id, month);
CREATE TABLE shipsite_contact_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL, message TEXT NOT NULL, created_at INTEGER NOT NULL);
