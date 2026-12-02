// /api/auth/*：Google 登录。站长未配置 GOOGLE_CLIENT_ID/SECRET 时，
// start 对脚本答 409 google_auth_not_configured，对浏览器 302 回站内页面。
import { json, readSession, createSessionToken, sessionCookie, CLEAR_COOKIE, SESSION_COOKIE, SESSION_TTL_MS } from "./util.mjs";

const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO = "https://openidconnect.googleapis.com/v1/userinfo";
const STATE_TTL_MS = 10 * 60 * 1000;

async function hmacHex(secret, text) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function b64url(text) {
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(text) {
  return atob(text.replace(/-/g, "+").replace(/_/g, "/"));
}

function sameOriginPath(candidate) {
  if (typeof candidate !== "string" || !candidate.startsWith("/") || candidate.startsWith("//")) return "/";
  return candidate;
}

export async function handleAuth(request, env, path) {
  const url = new URL(request.url);
  switch (path) {
    case "/api/auth/config":
      return json({ sign_in_ready: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) });
    case "/api/auth/google/start":
      return googleStart(request, env, url);
    case "/api/auth/google/callback":
      return googleCallback(request, env, url);
    case "/api/auth/me":
      return me(request, env);
    case "/api/auth/logout":
      return logout(request, env);
    default:
      return json({ error: "not_found" }, 404);
  }
}

// 未连接 Google 时：脚本（Accept 非 html）拿 409 + 错误码；
// 浏览器被送回站内一页，看到的是人话，不是一段 JSON。
function notConfigured(request, url) {
  const accept = request.headers.get("accept") ?? "";
  if (accept.includes("text/html") && !accept.includes("application/json")) {
    return Response.redirect(new URL("/?signin=not_configured", url.origin).toString(), 302);
  }
  return json({ error: "google_auth_not_configured" }, 409);
}

async function googleStart(request, env, url) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return notConfigured(request, url);
  }
  const returnTo = sameOriginPath(url.searchParams.get("to"));
  const payload = b64url(JSON.stringify({ n: crypto.randomUUID(), t: Date.now(), to: returnTo }));
  const state = `${payload}.${await hmacHex(env.SESSION_SECRET ?? "dev-only-insecure-secret", payload)}`;
  const redirectUri = `${url.origin}/api/auth/google/callback`;
  const authUrl = new URL(GOOGLE_AUTH);
  authUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  return Response.redirect(authUrl.toString(), 302);
}

async function googleCallback(request, env, url) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return notConfigured(request, url);
  }
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") ?? "";
  if (!code || !state.includes(".")) return json({ error: "bad_state" }, 401);
  const [payload, sig] = state.split(".");
  const expect = await hmacHex(env.SESSION_SECRET ?? "dev-only-insecure-secret", payload);
  if (sig !== expect) return json({ error: "bad_state" }, 401);
  let claim;
  try {
    claim = JSON.parse(fromB64url(payload));
  } catch {
    return json({ error: "bad_state" }, 401);
  }
  if (!claim || typeof claim.t !== "number" || Date.now() - claim.t > STATE_TTL_MS) {
    return json({ error: "bad_state" }, 401);
  }
  const tokenRes = await fetch(GOOGLE_TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${url.origin}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) return json({ error: "token_exchange_failed" }, 401);
  const tokens = await tokenRes.json();
  const infoRes = await fetch(GOOGLE_USERINFO, { headers: { authorization: `Bearer ${tokens.access_token}` } });
  if (!infoRes.ok) return json({ error: "userinfo_failed" }, 401);
  const info = await infoRes.json();
  if (!info.email) return json({ error: "userinfo_failed" }, 401);
  const userId = `google_${info.sub}`;
  await env.DB
    .prepare("INSERT INTO users (id, email, created_at) VALUES (?, ?, ?) ON CONFLICT (id) DO NOTHING")
    .bind(userId, info.email, Date.now())
    .run();
  const createdAt = Date.now();
  const expiresAt = createdAt + SESSION_TTL_MS;
  await env.DB
    .prepare("INSERT INTO sessions (user_id, expires_at, created_at) VALUES (?, ?, ?)")
    .bind(userId, expiresAt, createdAt)
    .run();
  const token = await createSessionToken(env, userId, createdAt);
  const dest = new URL(sameOriginPath(claim.to ?? "/"), url.origin);
  return new Response(null, {
    status: 303,
    headers: { location: dest.toString(), "set-cookie": sessionCookie(token, SESSION_TTL_MS / 1000) },
  });
}

async function me(request, env) {
  const { user, tier } = await readSession(env, request);
  const monthlyReports = tier === "member" ? 60 : 0;
  const { reportsRemaining } = await import("./util.mjs");
  const remaining = tier === "member" ? await reportsRemaining(env, user) : 0;
  return json({
    user: user ? { id: user.id, email: user.email } : null,
    tier,
    monthly_reports: monthlyReports,
    reports_remaining: remaining,
  });
}

async function logout(request, env) {
  const token = (request.headers.get("cookie") ?? "").match(new RegExp(`${SESSION_COOKIE}=([^;]+)`))?.[1];
  if (token && env.DB) {
    const parts = decodeURIComponent(token).split(".");
    if (parts.length === 3) {
      await env.DB
        .prepare("DELETE FROM sessions WHERE user_id = ? AND created_at = ?")
        .bind(parts[0], Number(parts[1]))
        .run();
    }
  }
  return json({ ok: true }, 200, { "set-cookie": CLEAR_COOKIE });
}
