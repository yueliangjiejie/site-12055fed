// 站点 /api 路由共用的工具：JSON 应答、哈希、会话读取。
// 全部注释与文案均为本站自有代码（worker.mjs 由本仓库维护）。

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extraHeaders,
    },
  });
}

export async function readJson(request) {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? body : null;
  } catch {
    return null;
  }
}

export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// 访客指纹：ip+ua 的哈希，只用于频控与匿名用量计数，不落原文。
export async function visitorHash(request) {
  const ip = request.headers.get("cf-connecting-ip") ?? "";
  const ua = request.headers.get("user-agent") ?? "";
  return sha256Hex(`${ip}|${ua}`);
}

// —— 会话：cookie 值 = <user_id>.<created_at>.<hmac>；按 contract 的 sessions 表
// （user_id, expires_at, created_at）定位行，HMAC 防伪造。
export const SESSION_COOKIE = "bazi_session";
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

async function hmacHex(secret, text) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function sessionSecret(env) {
  return env.SESSION_SECRET ?? "dev-only-insecure-secret";
}

export async function createSessionToken(env, userId, createdAt) {
  const payload = `${userId}.${createdAt}`;
  return `${payload}.${await hmacHex(sessionSecret(env), payload)}`;
}

export function parseCookie(header, name) {
  const match = (header ?? "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function sessionCookie(token, maxAgeSeconds) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

// 返回 { user, tier } ；tier 由该用户是否存在有效付费订单决定。
export async function readSession(env, request) {
  const token = parseCookie(request.headers.get("cookie"), SESSION_COOKIE);
  if (!token || !env.DB) return { user: null, tier: "free" };
  const parts = token.split(".");
  if (parts.length !== 3) return { user: null, tier: "free" };
  const [userId, createdAt, sig] = parts;
  const expect = await hmacHex(sessionSecret(env), `${userId}.${createdAt}`);
  if (sig !== expect) return { user: null, tier: "free" };
  const row = await env.DB
    .prepare("SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.user_id = ? AND s.created_at = ? AND s.expires_at > ?")
    .bind(userId, Number(createdAt), Date.now())
    .first();
  if (!row) return { user: null, tier: "free" };
  const paid = await env.DB
    .prepare("SELECT 1 FROM orders WHERE user_id = ? AND status = 'paid' LIMIT 1")
    .bind(row.id)
    .first();
  return { user: { id: row.id, email: row.email }, tier: paid ? "member" : "free" };
}

export function cookieHeaders(token, maxAgeSeconds) {
  return { "set-cookie": sessionCookie(token, maxAgeSeconds) };
}

export const CLEAR_COOKIE = `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;

export async function ensureUser(env, email) {
  const id = `google_${await sha256Hex(email)}`.slice(0, 40);
  await env.DB
    .prepare("INSERT INTO users (id, email, created_at) VALUES (?, ?, ?) ON CONFLICT (id) DO NOTHING")
    .bind(id, email, Date.now())
    .run();
  const row = await env.DB.prepare("SELECT id, email FROM users WHERE id = ?").bind(id).first();
  return row ?? { id, email };
}

export function monthKey(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 7);
}

// —— 用量：会员每月 60 次云端点题。返回剩余次数。
export async function reportsRemaining(env, user) {
  if (!user || !env.DB) return 0;
  const row = await env.DB
    .prepare("SELECT reports_used FROM usage_counters WHERE user_id = ? AND month = ?")
    .bind(user.id, monthKey())
    .first();
  const used = row?.reports_used ?? 0;
  return Math.max(0, 60 - used);
}

export async function consumeReport(env, user) {
  await env.DB
    .prepare(
      `INSERT INTO usage_counters (user_id, month, reports_used) VALUES (?, ?, 1)
       ON CONFLICT DO UPDATE SET reports_used = reports_used + 1`
    )
    .bind(user.id, monthKey())
    .run();
}
