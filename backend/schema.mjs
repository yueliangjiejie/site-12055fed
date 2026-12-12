// D1 兜底建表：形状与 migrations/0002_events.sql、0003_contact_contract.sql 一致。
// 部署时会用 wrangler d1 migrations apply 落库；但一个全新的库（本地/预览/重建）
// 在迁移没跑到之前也必须能写：访客的事件与留言不能因为库里还没建表就丢掉或 500。
// 这里在每次写入前 IF NOT EXISTS 一次（每个 isolate 只做一次，之后是缓存 promise），
// 建表失败才是真故障，向上抛出让路由回 500，而不是假装成功。

const DDL = [
  `CREATE TABLE IF NOT EXISTS shipsite_events (
     id TEXT PRIMARY KEY,
     name TEXT NOT NULL,
     path TEXT,
     props TEXT,
     occurred_at TEXT NOT NULL,
     sid TEXT
   )`,
  `CREATE INDEX IF NOT EXISTS shipsite_events_name_idx ON shipsite_events (name, occurred_at)`,
  `CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
     id TEXT PRIMARY KEY,
     path TEXT,
     payload TEXT,
     created_at TEXT
   )`,
  `CREATE INDEX IF NOT EXISTS shipsite_contact_messages_created_idx ON shipsite_contact_messages (created_at)`,
  `CREATE TABLE IF NOT EXISTS shipsite_contact_rate (
     ip_hash TEXT NOT NULL,
     created_at INTEGER NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS shipsite_contact_rate_idx ON shipsite_contact_rate (ip_hash, created_at)`,
];

const pending = new WeakMap();

export function ensureSchema(env) {
  if (!env?.DB) return Promise.reject(new Error("no_db_binding"));
  let p = pending.get(env);
  if (!p) {
    p = env.DB.batch(DDL.map((sql) => env.DB.prepare(sql))).then(() => true);
    p.catch(() => pending.delete(env));
    pending.set(env, p);
  }
  return p;
}
