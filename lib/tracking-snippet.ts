// 标准 Shipsite 事件上报片段（owner-accounts.md 数据线）。每个页面的文档都带这
// 段内联脚本（PageRenderer 的 <head> 与 404 文档的 <body>）：
//   1. 保证 window.__shipsiteEvents 队列存在（观察方读它）；
//   2. 页面加载时发一条 page_view 信标到本站 Worker 的 /api/_site/events，
//      sendBeacon 优先（离开页面也能送达），fetch keepalive 兜底；
//   3. 每次页面浏览只发一条（__shipsitePageViewSent 守卫，客户端路由切换
//      由 components/site/PageViewTracker.tsx 接手）。
// 内联脚本哈希由 postbuild 的 generate-csp-manifest.mjs 扫描 dist 后写入 CSP
// 白名单，无需另行登记。统计失败静默，不打扰访客。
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
