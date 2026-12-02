-- 0003_contact_contract
-- 联系表单改成 owner-accounts.md 约定的收件箱表结构：
--   shipsite_contact_messages (id TEXT PRIMARY KEY, path TEXT, payload TEXT, created_at TEXT)
-- id 形如 msg_ + 16 位小写十六进制，payload 为 {"name","email","message"} 的 JSON，
-- created_at 为 ISO 时间串。站长收件箱读生产库的这张表，别的形状的行不会出现在收件箱里。
-- 频控另存一张表，不往收件箱表上加列。

ALTER TABLE shipsite_contact_messages RENAME TO shipsite_contact_messages_legacy;

CREATE TABLE shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT,
  created_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_contact_created ON shipsite_contact_messages(created_at);

-- 老行按新形状搬过来，不丢历史留言。
INSERT INTO shipsite_contact_messages (id, path, payload, created_at)
SELECT 'msg_' || lower(substr(hex(randomblob(8)), 1, 16)),
       '/contact/',
       json_object('name', '', 'email', email, 'message', message),
       strftime('%Y-%m-%dT%H:%M:%fZ', created_at / 1000, 'unixepoch')
FROM shipsite_contact_messages_legacy;

DROP TABLE shipsite_contact_messages_legacy;

CREATE TABLE IF NOT EXISTS shipsite_contact_rate (
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_contact_rate ON shipsite_contact_rate(ip_hash, created_at);
