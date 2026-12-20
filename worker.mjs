// CSP script-src (CSP_SCRIPT_SRC wrangler var):
//   unset / anything else -> no script-src of either kind (the default). The
//                            enforced header still carries base-uri,
//                            object-src, frame-src, frame-ancestors and
//                            form-action on every response.
//   "enforce"             -> script-src joins the enforced header, by an
//                            explicit per-site decision.
// The default used to be Content-Security-Policy-Report-Only with no report
// endpoint: it enforced nothing, reported nowhere, and every browser logged a
// console error about it on every page, which the QA tester reported as the
// site's defect (Mashup Creator run_0a7bd2d5-2e9-infra-qa, 2026-11-14).
// Enforcing by default is not safe yet: the sites' ad and analytics tags load
// scripts the allowlist cannot foresee, and a blocked script is a broken tool
// or lost revenue that nothing on the page reports.
// The enforce allowlist comes from dist/__shipsite/csp.json (written by the
// postbuild generate-csp-manifest.mjs): per-route sha256 hashes for inline
// scripts plus the sanctioned external script hosts, with 'wasm-unsafe-eval'
// and blob: for the in-browser tools (WebAssembly decoders, blob-URL workers
// and audio worklets). A missing manifest or an unmapped route fails open: no
// script-src is sent for that response, with a console note so the gap is
// observable.
const cspManifestCache = new WeakMap();

function loadCspManifest(env, requestUrl) {
  let cached = cspManifestCache.get(env.ASSETS);
  if (!cached) {
    cached = env.ASSETS.fetch(new URL("/__shipsite/csp.json", requestUrl))
      .then(async (response) => {
        if (!response.ok) throw new Error(`status_${response.status}`);
        const manifest = await response.json();
        if (!manifest || typeof manifest !== "object" || typeof manifest.routes !== "object" || manifest.routes === null) {
          throw new Error("malformed_manifest");
        }
        return manifest;
      })
      .catch((error) => {
        console.warn(`csp-manifest-unavailable: withholding script-src (fail-open): ${error?.message ?? error}`);
        return null;
      });
    cspManifestCache.set(env.ASSETS, cached);
  }
  return cached;
}

// Request pathname -> manifest route key. Must stay behavior-identical to
// routeKeyForDistPath in scripts/generate-csp-manifest.mjs.
export function cspRouteKey(pathname) {
  let path = pathname;
  if (path.endsWith("/index.html")) path = path.slice(0, -"/index.html".length);
  else if (path.endsWith(".html")) path = path.slice(0, -".html".length);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path === "" ? "/" : path;
}

// huggingface.co answers a model download whose Referer is a *.workers.dev
// page with a 404 and no CORS header, while the same request with no Referer,
// or with a custom-domain or pages.dev Referer, gets its CDN redirect and
// Access-Control-Allow-Origin (measured 2026-11-17). Under
// strict-origin-when-cross-origin every preview's on-device model failed to
// load and the tool fell back silently (Mashup Creator HTDemucs). A page on
// workers.dev (previews, dev Workers, a site with no domain yet) therefore
// sends no Referer off its own origin; a site on its own domain keeps the
// default policy, so ad networks, partners' referral reports and API keys
// restricted by referrer still see where the visitor came from. Must stay
// behavior-identical to referrerPolicyFor in worker.backend.mjs.
export function referrerPolicyFor(requestUrl) {
  let host = "";
  try { host = new URL(requestUrl).hostname.toLowerCase(); } catch { /* unparsable: strictest */ return "same-origin"; }
  return host === "workers.dev" || host.endsWith(".workers.dev") ? "same-origin" : "strict-origin-when-cross-origin";
}

// Search hygiene the asset layer leaves out (claude-seo audit of Beat Maker,
// 2026-11-18). Must stay behavior-identical to the same functions in
// worker.backend.mjs.
// - A visitor or crawler on plain http is sent to https once, permanently.
//   HSTS only works after a first https visit, and http answered 200, so
//   every page also existed at a second, insecure URL. Local hosts
//   (wrangler dev, the local stack) keep http.
export function httpsRedirectFor(requestUrl) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  if (url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || /^[\d.]+$/.test(host) || host.startsWith("[")) return null;
  url.protocol = "https:";
  return url.toString();
}

// - A page or crawler request is moved with 301. Any other method (a
//   webhook or form POST sent to http) gets 308, because a 301 lets the
//   client resend it as a GET without its body.
export function httpsRedirectStatus(method) {
  return method === "GET" || method === "HEAD" ? 301 : 308;
}

// - The asset layer's trailing-slash redirect (/pricing -> /pricing/) is a
//   307, which says "temporary"; the slash URL is the canonical one for
//   good, so the redirect says so (308 keeps the method like 307 does).
export function permanentRedirectStatus(status) {
  return status === 307 ? 308 : status;
}

// - Next's hashed build output (/_next/static/), and the platform files
//   emit-static-assets.mjs names by their hash (/__shipsite/static/), never
//   change under their name, yet they were served max-age=0, so every page
//   view re-checked every script and stylesheet. Hashed files are cached for
//   a year, on a 304 too, since a revalidation answer replaces the cached
//   headers.
export function cacheControlFor(pathname, status) {
  return (status === 200 || status === 304) && (pathname.startsWith("/_next/static/") || pathname.startsWith("/__shipsite/static/")) ? "public, max-age=31536000, immutable" : null;
}

// 保留的公共哈希样式表（production 404 恢复）。一次部署换掉 CSS 哈希后，旧哈希
// 的样式表 404，而缓存里还留着它：对恰好是公共哈希 CSS 的 GET 请求（无查询串、
// 无 Authorization、无 Range），404 时先查缓存，命中且确为 text/css 才原样返回；
// 200 的 CSS 则写入缓存（waitUntil，不阻塞交付）。预览环境、非 GET、带查询串或
// 请求头的请求一律原样放行；缓存读写失败也绝不阻塞资产交付。
async function retainedStyle(request, response, env, ctx) {
  const url = new URL(request.url);
  if (env.SHIPSITE_ENVIRONMENT !== "production" || request.method !== "GET" || url.search ||
      request.headers.has("Authorization") || request.headers.has("Range") ||
      !/^\/(?:_next\/static\/(?:chunks|css)|__shipsite\/static)\/(?:recipe\.)?[a-z0-9_-]{8,}\.css$/i.test(url.pathname)) return response;
  try {
    const cache = globalThis.caches?.default;
    if (!cache) return response;
    if (response.status === 404) {
      const old = await cache.match(url.href);
      if (old?.status === 200 && old.headers.get("X-Shipsite-Style") === "1" && /^text\/css\b/i.test(old.headers.get("Content-Type"))) return old;
    }
    if (ctx?.waitUntil && response.status === 200 && /^text\/css\b/i.test(response.headers.get("Content-Type")) &&
        !response.headers.has("Set-Cookie") && !/private|no-store/i.test(response.headers.get("Cache-Control"))) {
      const copy = new Response(response.clone().body, { headers: {
        "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=2592000, immutable", "X-Shipsite-Style": "1",
      } });
      ctx.waitUntil(cache.put(url.href, copy).catch(() => {}));
    }
  } catch { /* Cache availability never blocks asset delivery. */ }
  return response;
}

import { handleApi } from "./backend/router.mjs";
// 标准 Shipsite 事件上报片段（owner-accounts.md 数据线）：服务端注入每个 HTML
// 页面的 </head> 前。站点 JSX 不允许写 <script>（js_admission: inline_embed），
// 所以文档级片段在 Worker 注入，而不是渲染进静态导出的页面。
import { TRACKING_SNIPPET_JS } from "./backend/tracking-snippet.mjs";

// 交付可靠性：fetch 只做一件事——呼叫 handleRequest 並捕捉任何未預期的例外。
// 過去若處理途中拋錯（例如注入追蹤片段前讀取 HTML 本文時串流出錯），執行環境
// 會直接斷線，訪客看到 ERR_CONNECTION_CLOSED 而不是任何回應（QA
// run_9439579b-774-infra-qa 對 / 的觀察）。任何內部失敗都退回資產層重取一次；
// 連資產層也失敗時，仍回一個最小 503 文字回應——連線永不被丟下。此為交付路徑
// 的防護，不改變任何路由、內容或應用邏輯：handleRequest 的行為與過去完全一致。
async function handleRequest(request, env, ctx) {
    const secureUrl = httpsRedirectFor(request.url);
    if (secureUrl) return new Response(null, { status: httpsRedirectStatus(request.method), headers: { Location: secureUrl, "Cache-Control": "public, max-age=3600" } });
    const requestUrl = new URL(request.url);
    // 舊合婚路由統一導向新的主要網址 /hepan/（站主整版要求）：/hehun/ 與任何
    // ?mode=hehun 都 301 到 /hepan/，其餘查詢參數保留。
    if (/^\/hehun\/?$/i.test(requestUrl.pathname) || requestUrl.searchParams.get("mode") === "hehun") {
      const search = new URLSearchParams(requestUrl.search);
      search.delete("mode");
      const qs = search.toString();
      const headers = new Headers({ Location: `/hepan/${qs ? `?${qs}` : ""}`, "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" });
      if (env.SHIPSITE_ENVIRONMENT !== "production") headers.set("X-Robots-Tag", "noindex, nofollow");
      return new Response(null, { status: request.method === "GET" || request.method === "HEAD" ? 301 : 308, headers });
    }
    // 站点自己的 /api 路由（登录、点题报告、支付、联系表单、行为事件）。
    if (requestUrl.pathname.startsWith("/api/")) {
      const apiResponse = await handleApi(request, env, requestUrl);
      // A Response built by Response.redirect() (or Response.json() of a
      // redirect) carries immutable headers: setting one throws
      // "Can't modify immutable headers", which the runtime answers as a 500.
      // Copy the headers into a fresh Response instead, so every API answer —
      // a 302 included — keeps the transport headers without a throw.
      const apiHeaders = new Headers(apiResponse.headers);
      apiHeaders.set("X-Content-Type-Options", "nosniff");
      apiHeaders.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
      if (env.SHIPSITE_ENVIRONMENT !== "production") apiHeaders.set("X-Robots-Tag", "noindex, nofollow");
      const nullBody = apiResponse.status === 204 || apiResponse.status === 304;
      return new Response(nullBody ? null : apiResponse.body, {
        status: apiResponse.status,
        statusText: apiResponse.statusText,
        headers: apiHeaders,
      });
    }
    // 生产 Worker 在 workers.dev 上被访问、而站点公开地址是自有域名时，301 到同路径
    // （上线连域后把访客与搜索排名一起搬过去）。目标仍是 workers.dev 时不重定向。
    if (env.SHIPSITE_ENVIRONMENT === "production" && env.NEXT_PUBLIC_SITE_URL) {
      try {
        const siteUrl = new URL(env.NEXT_PUBLIC_SITE_URL);
        if (requestUrl.hostname.endsWith(".workers.dev") && !siteUrl.hostname.endsWith(".workers.dev") && siteUrl.hostname !== requestUrl.hostname) {
          return new Response(null, { status: 301, headers: { Location: `${siteUrl.origin}${requestUrl.pathname}${requestUrl.search}`, "Cache-Control": "public, max-age=3600" } });
        }
      } catch {}
    }
    let response = await env.ASSETS.fetch(request);
    // 公共资产响应先过 retainedStyle（production 404 时从缓存恢复旧哈希样式表、
    // 200 的 CSS 顺手留档），await 之后才计算下方任何响应头，保证恢复出来的
    // 响应的 Content-Type / 状态码被如实沿用。
    response = await retainedStyle(request, response, env, ctx);
    const headers = new Headers(response.headers);
    const cacheControl = cacheControlFor(new URL(request.url).pathname, response.status);
    if (cacheControl) headers.set("Cache-Control", cacheControl);
    // 站点自己的事件上报（owner-accounts.md 数据线）：每个 HTML 页面（含 404
    // 文档、直接请求的 .html）的 </head> 前注入标准 Shipsite 片段 —— GET 请求
    // 才注（访客浏览是 GET；HEAD 不带正文），非 HTML 资产（脚本、图片、JSON）
    // 一律不动。改写正文后 content-length 由运行时按新长度重算，须先删旧值。
    let body = response.body;
    if (request.method === "GET" && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const html = await response.text();
      const closeHead = html.match(/<\/head>/i);
      body = closeHead
        ? `${html.slice(0, closeHead.index)}<script>${TRACKING_SNIPPET_JS}</script>${html.slice(closeHead.index)}`
        : html;
      headers.delete("Content-Length");
    }
    // The assets layer answers a miss (404) with no Content-Type header at
    // all. Paired with the nosniff header this worker always sets, firefox
    // reports any such script/style miss as `blocked due to MIME type ("")
    // mismatch` — which reads like a serving bug and buried a propagation
    // 404 behind a MIME mystery (run_2873ca24-9c0-infra, 2026-08-12). A body
    // without a declared type is served as plain text, so the block message
    // names an honest type and the 404 stays diagnosable as a 404.
    if (!headers.has("Content-Type")) headers.set("Content-Type", "text/plain; charset=utf-8");
    const preview = env.SHIPSITE_ENVIRONMENT === "preview";
    if (preview) headers.set("X-Robots-Tag", "noindex, nofollow");
    headers.set("Content-Security-Policy", `base-uri 'self'; object-src 'none'; frame-src 'self' https://www.youtube-nocookie.com; frame-ancestors ${preview ? "https://shipsite.ai https://www.shipsite.ai" : "'none'"}; form-action 'self' https://accounts.google.com https://connect.stripe.com`);
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    headers.set("X-Content-Type-Options", "nosniff");
    if (!preview) headers.set("X-Frame-Options", "DENY");
    else headers.delete("X-Frame-Options");
    headers.set("Referrer-Policy", referrerPolicyFor(request.url));
    headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
    if (env.CF_VERSION_METADATA?.id) headers.set("X-Shipsite-Worker-Version", env.CF_VERSION_METADATA.id);
    const enforceScriptSrc = String(env.CSP_SCRIPT_SRC ?? "").toLowerCase() === "enforce";
    if (enforceScriptSrc && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      // Unknown paths serve the exported 404 page, so its hashes are the
      // right ones for every 404 response regardless of the requested path.
      const routeKey = response.status === 404 ? "/404" : cspRouteKey(new URL(request.url).pathname);
      const hashes = manifest?.routes?.[routeKey];
      if (Array.isArray(hashes)) {
        const hosts = Array.isArray(manifest.hosts) ? manifest.hosts : [];
        const scriptSrc = ["script-src 'self' 'wasm-unsafe-eval' blob:", ...hosts, ...hashes.map((hash) => `'${hash}'`)].join(" ");
        headers.set("Content-Security-Policy", `${headers.get("Content-Security-Policy")}; ${scriptSrc}; worker-src 'self' blob:`);
      } else if (manifest) {
        console.warn(`csp-route-unmapped:${routeKey} — withholding script-src (fail-open)`);
      }
    }
    const status = permanentRedirectStatus(response.status);
    return new Response(body, { status, statusText: status === response.status ? response.statusText : "Permanent Redirect", headers });
}

export default {
  async fetch(request, env, ctx) {
    let response;
    try {
      response = await handleRequest(request, env, ctx);
    } catch (error) {
      const path = new URL(request.url).pathname;
      console.warn(`fetch-fallback:${path}: ${error?.message ?? error}`);
      try {
        const asset = await env.ASSETS.fetch(request);
        const headers = new Headers(asset.headers);
        headers.set("X-Content-Type-Options", "nosniff");
        headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
        if (env.SHIPSITE_ENVIRONMENT !== "production") {
          headers.set("X-Robots-Tag", "noindex, nofollow");
        }
        response = new Response(asset.body, { status: asset.status || 200, headers });
      } catch (fallbackError) {
        console.warn(`fetch-fallback-assets-failed:${path}: ${fallbackError?.message ?? fallbackError}`);
        const headers = new Headers({
          "Content-Type": "text/plain; charset=utf-8",
          "Retry-After": "30",
          "X-Content-Type-Options": "nosniff",
        });
        headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
        if (env.SHIPSITE_ENVIRONMENT !== "production") {
          headers.set("X-Robots-Tag", "noindex, nofollow");
        }
        response = new Response("服務暫時無法回應，請稍後重新整理。\nService temporarily unavailable, please retry.\n", { status: 503, headers });
      }
    }
    return response;
  },
};
