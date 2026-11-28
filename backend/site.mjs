// /api/_site/*：联系表单（D1 存储 + 频控）与站点行为事件（owner-accounts.md 要求的
// 数据线：QA 读 shipsite_events 表）。事件只收白名单名称，属性限 2KB。
import { json, readJson, sha256Hex, visitorHash } from "./util.mjs";

const EVENT_NAMES = new Set([
  "page_view",
  "task_start",
  "task_complete",
  "checkout",
  "purchase",
  "refund",
  "upgrade_click",
  "contact_submit",
]);

export async function handleSite(request, env, path) {
  if (path === "/api/_site/contact") return contact(request, env);
  if (path === "/api/_site/events") return events(request, env);
  return json({ error: "not_found" }, 404);
}

async function contact(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const body = await readJson(request);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 2) {
    return json({ error: "invalid_input" }, 400);
  }
  const ipHash = await visitorHash(request);
  const oneHourAgo = Date.now() - 60 * 60 * 1000;
  const row = await env.DB
    .prepare("SELECT COUNT(*) AS n FROM shipsite_contact_messages WHERE created_at > ? AND ip_hash = ?")
    .bind(oneHourAgo, ipHash)
    .first();
  if ((row?.n ?? 0) >= 3) return json({ error: "rate_limited", retry_after_seconds: 3600 }, 429);
  await env.DB
    .prepare("INSERT INTO shipsite_contact_messages (email, message, ip_hash, created_at) VALUES (?, ?, ?, ?)")
    .bind(email, message.slice(0, 4000), ipHash, Date.now())
    .run();
  return json({ ok: true, stored: true });
}

async function events(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const body = await readJson(request);
  const list = Array.isArray(body?.events) ? body.events.slice(0, 20) : [];
  let stored = 0;
  for (const event of list) {
    const name = typeof event?.name === "string" ? event.name : "";
    if (!EVENT_NAMES.has(name)) continue;
    const id = typeof event?.id === "string" && event.id.length <= 64 ? event.id : await sha256Hex(`${name}:${Date.now()}:${crypto.randomUUID()}`);
    const propsText = event?.props && typeof event.props === "object" ? JSON.stringify(event.props).slice(0, 2048) : null;
    const path = typeof event?.path === "string" ? event.path.slice(0, 256) : null;
    const occurredAt = typeof event?.occurred_at === "string" ? event.occurred_at.slice(0, 40) : new Date().toISOString();
    await env.DB
      .prepare("INSERT OR IGNORE INTO shipsite_events (id, name, path, props, occurred_at) VALUES (?, ?, ?, ?, ?)")
      .bind(id, name, path, propsText, occurredAt)
      .run();
    stored += 1;
  }
  return json({ ok: true, stored });
}
