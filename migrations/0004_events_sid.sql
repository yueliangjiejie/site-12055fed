-- 0004_events_sid: shipsite_events 补 sid 列（owner-accounts.md 的事件契约：
-- sid 是页面随事件发来的本次访问 id，"session" 模式且访客同意后才有值，
-- aggregate 模式发空；旧库已建表，只能用 ALTER 补列）。
ALTER TABLE shipsite_events ADD COLUMN sid TEXT;
