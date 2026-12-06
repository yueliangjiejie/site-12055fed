// 标准 Shipsite 事件上报片段（owner-accounts.md 数据线）。worker.mjs 在服务端把这段
// 内联脚本注入每个 HTML 页面（含 404 文档）的 </head> 前 —— 站点自己的 JSX 不允许写
// <script>（js_admission: inline_embed，只有平台外壳的 JSON-LD 例外），所以文档级
// 片段放在 Worker，服务端注入：
//   1. 保证 window.__shipsiteEvents 队列存在（观察方读它）；
//   2. 页面加载时发一条 page_view 信标到本站 Worker 的 /api/_site/events，
//      sendBeacon 优先（离开页面也能送达），fetch keepalive 兜底；
//   3. 每次页面浏览只发一条（__shipsitePageViewSent 守卫，客户端路由切换
//      由 components/site/PageViewTracker.tsx 接手）。
// 内联脚本哈希由 postbuild 的 generate-csp-manifest.mjs 单独追加进 CSP 白名单
// （脚本在服务端注入，不在 dist HTML 里，扫描不到）。统计失败静默，不打扰访客。
export const TRACKING_SNIPPET_JS = `(function () {
  if (!window.__shipsiteEvents) window.__shipsiteEvents = [];
  if (window.__shipsitePageViewSent) return;
  window.__shipsitePageViewSent = true;
  var path = window.location.pathname;
  window.__shipsiteEvents.push({ name: "page_view", path: path, at: new Date().toISOString() });
  var payload = JSON.stringify({
    name: "page_view",
    path: path,
    environment: "production",
    props: { entrance: true }
  });
  var url = "/api/_site/events";
  try {
    if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([payload], { type: "application/json" }))) return;
  } catch (e) {}
  try {
    fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: payload, keepalive: true }).catch(function () {});
  } catch (e) {}
})();`;
