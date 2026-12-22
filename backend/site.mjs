// /api/_site/*：联系表单（D1 存储 + 频控）与站点行为事件（owner-accounts.md 要求的
// 数据线：QA 读 shipsite_events 表）。事件只收白名单名称，属性限 2KB。
// 联系表单写的是站长收件箱读的那张表：shipsite_contact_messages
// (id TEXT PRIMARY KEY, path TEXT, payload TEXT, created_at TEXT)。
import { json, readJson, sha256Hex, visitorHash } from "./util.mjs";
import { ensureSchema } from "./schema.mjs";

const EVENT_NAMES = new Set([
  "page_view",
  "task_start",
  "task_complete",
  "result_download",
  "contact_submit",
  "checkout",
  "purchase",
  "refund",
  "upgrade_click",
  "task_error",
  "tool_job",
  "export",
]);

function hex16() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function handleSite(request, env, path) {
  if (path === "/api/_site/contact") return contact(request, env);
  if (path === "/api/_site/events") return events(request, env);
  if (path === "/api/_site/stats") return stats(request, env);
  return json({ error: "not_found" }, 404);
}

async function contact(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const body = await readJson(request);
  const email = typeof body?.email === "string" ? body.email.trim().slice(0, 200) : "";
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 80) : "";
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 4000) : "";
  const path = typeof body?.path === "string" && body.path.startsWith("/") ? body.path.slice(0, 200) : "/contact/";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 2) {
    return json({ ok: false, error: "invalid_input" }, 400);
  }
  const ipHash = await visitorHash(request);
  try {
    // 新库（本地预览、重建的库）也能写入：表不存在时按 migrations 的形状补上。
    await ensureSchema(env);
  } catch (error) {
    console.error(`contact-schema-failed:${error?.message ?? error}`);
    return json({ ok: false, error: "store_failed" }, 500);
  }
  const oneHourAgo = Date.now() - 60 * 60 * 1000;
  const row = await env.DB
    .prepare("SELECT COUNT(*) AS n FROM shipsite_contact_rate WHERE created_at > ? AND ip_hash = ?")
    .bind(oneHourAgo, ipHash)
    .first();
  if ((row?.n ?? 0) >= 5) return json({ ok: false, error: "rate_limited", retry_after_seconds: 3600 }, 429);

  const id = `msg_${hex16()}`;
  const payload = JSON.stringify({ name, email, message });
  const createdAt = new Date().toISOString();
  try {
    await env.DB
      .prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)")
      .bind(id, path, payload, createdAt)
      .run();
  } catch (error) {
    console.error(`contact-store-failed:${error?.message ?? error}`);
    return json({ ok: false, error: "store_failed" }, 500);
  }
  await env.DB
    .prepare("INSERT INTO shipsite_contact_rate (ip_hash, created_at) VALUES (?, ?)")
    .bind(ipHash, Date.now())
    .run();
  return json({ ok: true, stored: true, id });
}

async function events(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const body = await readJson(request);
  // 客户端按 owner-accounts.md 的契约每事件 POST 一个对象 {name, path, props, sid}；
  // 批量 {events:[...]} 也接受，便于重试批次。
  const list = Array.isArray(body?.events)
    ? body.events.slice(0, 20)
    : body && typeof body === "object" && typeof body.name === "string"
      ? [body]
      : [];
  try {
    // 部署时会应用 migrations；这里兜底，让全新的库也能把事件落下来。
    await ensureSchema(env);
  } catch (error) {
    console.error(`events-schema-failed:${error?.message ?? error}`);
    return json({ ok: false, error: "store_failed" }, 500);
  }
  let stored = 0;
  for (const event of list) {
    const name = typeof event?.name === "string" ? event.name : "";
    if (!EVENT_NAMES.has(name)) continue;
    // owner-accounts.md 的事件契约：id 是 "evt_" + 16 位小写十六进制；sid 是页面
    // 发来的本次访问 id（session 模式且同意后才有值，aggregate 模式发空），照收落库，
    // 不在服务端另造。
    const id = typeof event?.id === "string" && /^evt_[0-9a-f]{16}$/.test(event.id) ? event.id : `evt_${hex16()}`;
    const propsText = event?.props && typeof event.props === "object" ? JSON.stringify(event.props).slice(0, 2048) : null;
    const path = typeof event?.path === "string" ? event.path.slice(0, 256) : null;
    const occurredAt = typeof event?.occurred_at === "string" ? event.occurred_at.slice(0, 40) : new Date().toISOString();
    const sid = typeof event?.sid === "string" && /^[0-9a-zA-Z_-]{1,64}$/.test(event.sid) ? event.sid : "";
    await env.DB
      .prepare("INSERT OR IGNORE INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(id, name, path, propsText, occurredAt, sid)
      .run();
    stored += 1;
  }
  return json({ ok: true, stored });
}

// 近 7 天真实结果数：从 shipsite_events 统计 task_complete（工具真实跑到出结果才记），
// 给价格页报价旁「近 7 天真实完成的排盘」那一行用。只报真实发生的数字；
// 库不可达或表缺失时答 503，页面宁可空着这一行，也不显示占位或编造的数字。
async function stats(request, env) {
  if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  try {
    await ensureSchema(env);
  } catch (error) {
    console.error(`stats-schema-failed:${error?.message ?? error}`);
    return json({ ok: false, error: "store_failed" }, 503);
  }
  try {
    // 公开周结果只数真实访客：自动化与测试标记的事件带 probe:1
    // （lib/shipsite-events.ts、lib/track.ts 的排除契约），在这里剔除，
    // 探测排盘不混进「近 7 天真实完成的排盘」。
    const row = await env.DB
      .prepare(
        "SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'task_complete' AND occurred_at > ?" +
          " AND (props IS NULL OR (props NOT LIKE '%\"probe\":1%' AND props NOT LIKE '%\"probe\":true%'))",
      )
      .bind(since)
      .first();
    return json({ ok: true, results_7d: row?.n ?? 0, since });
  } catch (error) {
    console.error(`stats-failed:${error?.message ?? error}`);
    return json({ ok: false, error: "store_failed" }, 503);
  }
}
