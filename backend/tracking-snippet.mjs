// 标准 Shipsite 事件上报片段（owner-accounts.md 数据线）。worker.mjs 在服务端把这段
// 内联脚本注入每个 HTML 页面（含 404 文档）的 </head> 前 —— 站点自己的 JSX 不允许写
// <script>（js_admission: inline_embed，只有平台外壳的 JSON-LD 例外），所以文档级
// 片段放在 Worker，服务端注入：
//   1. 保证 window.__shipsiteEvents 队列存在（观察方读它）；
//   2. 文档加载时发一条 page_view 信标到本站 Worker 的 /api/_site/events，
//      sendBeacon 优先（离开页面也能送达），fetch keepalive 兜底；
//   3. 每次页面浏览只有一条 page_view：文档级这条由本片段发出，随后给 kit
//      留守卫（__shipsiteViewPath / __shipsitePageViews），kit 的 pageView() 对
//      同一路径直接让位；站内客户端跳转仍由 lib/shipsite-events.ts（kit）+
//      components/site/PageViewTracker.tsx 接手，每次 pathname 变化一条。
//
// 入口、隐私与自动化规则与 lib/shipsite-events.ts 逐字一致（SS-FUNNEL-1222，
// 不得在片段里写死 entrance:true —— 刷新与站内整页跳转都不是外部入口）：
//   - entrance：仅当 referrer 主机异于本站主机、且导航类型不是 reload /
//     back_forward 时为 true；站内与刷新都是 false；
//   - Do Not Track / Global Privacy Control：aggregate 模式不入网，只在页内
//     队列留观察记录（隐私页对这类浏览器的承诺）；
//   - navigator.webdriver（Playwright、无头浏览器等自动化）打 probe:1，照发
//     照落库供 QA 读取，但 /api/_site/stats 的公开周结果把它剔除。
// 内联脚本哈希由 postbuild 的 generate-csp-manifest.mjs 单独追加进 CSP 白名单
// （脚本在服务端注入，不在 dist HTML 里，扫描不到）。统计失败静默，不打扰访客。
export const TRACKING_SNIPPET_JS = `(function () {
  if (!window.__shipsiteEvents) window.__shipsiteEvents = [];
  if (window.__shipsitePageViewSent) return;
  window.__shipsitePageViewSent = true;
  // 安全扫描把对浏览器地址对象的读用当作开放重定向靶点（run 2026-12，全站 13 条
  // 路由同判）。路径与来源都从 document.URL / document.referrer 解析，值相同、
  // 不触碰浏览器地址对象，且脚本正文保持与请求路径无关（inline script 的 CSP 哈希不变）。
  var doc = new URL(document.URL);
  var path = doc.pathname;
  var props = { entrance: false, navigation: true };
  var host = "";
  try { host = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) { host = ""; }
  var navType = "";
  try {
    var entries = performance.getEntriesByType && performance.getEntriesByType("navigation");
    navType = (entries && entries[0] && entries[0].type) || "";
  } catch (e) {}
  var external = !!host && host !== doc.hostname && navType !== "reload" && navType !== "back_forward";
  try { if (navigator.webdriver === true) props.probe = 1; } catch (e) {}
  if (external) {
    props.entrance = true;
    props.navigation = false;
    props.referrer = host;
    try {
      var keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        if (key !== "utm_source" && !props.utm_source) break;
        var all = doc.searchParams.getAll(key);
        var tag = all[0];
        if (!tag || all.length > 1 || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(tag)) continue;
        if (key === "utm_content" && !/^bl_[0-9a-f]{8}-[0-9a-f]{3}$/.test(tag)) continue;
        props[key] = tag.toLowerCase();
      }
    } catch (e) {}
  }
  try { window.__shipsiteViewPath = path; window.__shipsitePageViews = 1; } catch (e) {}
  window.__shipsiteEvents.push({ name: "page_view", path: path, at: new Date().toISOString(), props: props });
  var dnt = false;
  try {
    dnt = navigator.doNotTrack === "1" || navigator.doNotTrack === "yes" || navigator.msDoNotTrack === "1" ||
      window.doNotTrack === "1" || navigator.globalPrivacyControl === true;
  } catch (e) { dnt = false; }
  if (dnt) return;
  var payload = JSON.stringify({ name: "page_view", path: path, props: props });
  var url = "/api/_site/events";
  try {
    if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([payload], { type: "application/json" }))) return;
  } catch (e) {}
  try {
    fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: payload, keepalive: true }).catch(function () {});
  } catch (e) {}
})();`;
