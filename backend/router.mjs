// /api 调度：各域模块（auth/report/pay/site）各自按 path 分发；这里统一限速、错误兜底与 404。
import { handleAuth } from "./auth.mjs";
import { handleReport } from "./report.mjs";
import { handlePay } from "./pay.mjs";
import { handleSite } from "./site.mjs";
import { json } from "./util.mjs";

// 合同限速（每分钟每 IP；isolate 内存滑动窗口，够挡误触与重放；联系表单另有 3/小时 落库版）。
const RATE_LIMITS = {
  "/api/report/generate": 60,
  "/api/pay/checkout": 10,
  "/api/pay/webhook": 240,
  "/api/_site/contact": 10,
  "/api/_site/events": 240,
  "/api/_site/stats": 60,
};
const WINDOW_MS = 60_000;
const buckets = new Map();

function rateLimited(path, ip) {
  const max = RATE_LIMITS[path];
  if (!max) return false;
  const now = Date.now();
  const key = `${path}|${ip}`;
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  hits.push(now);
  buckets.set(key, hits);
  return hits.length > max;
}

export async function handleApi(request, env, url) {
  const path = url.pathname;
  try {
    if (rateLimited(path, request.headers.get("cf-connecting-ip") ?? "0.0.0.0")) {
      return json({ error: "rate_limited" }, 429);
    }
    if (path === "/api/report/generate") return await handleReport(request, env, path);
    if (path.startsWith("/api/auth/")) return await handleAuth(request, env, path);
    if (path.startsWith("/api/pay/")) return await handlePay(request, env, path);
    if (path.startsWith("/api/_site/")) return await handleSite(request, env, path);
    return json({ error: "not_found" }, 404);
  } catch (error) {
    console.error(`api-error:${path}:${error?.message ?? error}`);
    return json({ error: "internal_error" }, 500);
  }
}
