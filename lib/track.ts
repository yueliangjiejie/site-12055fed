"use client";
// 事件上報：訪問 / 工具開始 / 工具完成 / 結果下載 都發到本站 Worker 的 /api/_site/events。
// 按 owner-accounts.md 的做法：事件同時推進 window.__shipsiteEvents（觀察 STEPS 讀它），
// 並用 sendBeacon（離開頁面也能送達）POST 到本站 Worker，落 D1 的 shipsite_events。
// 統計不該打擾訪客：失敗靜默。
type EventProps = Record<string, string | number | boolean | null | undefined>;

export type SiteEventName =
  | "page_view"
  | "task_start"
  | "task_complete"
  | "result_download"
  | "export"
  | "contact_submit"
  | "task_error"
  | "tool_job";

export type SiteEvent = { name: SiteEventName; path: string; at: string };

declare global {
  interface Window {
    __shipsiteEvents?: SiteEvent[];
  }
}

function pushObserved(name: SiteEventName, path: string) {
  const list = (window.__shipsiteEvents = window.__shipsiteEvents || []);
  list.push({ name, path, at: new Date().toISOString() });
}

// 与 lib/shipsite-events.ts（平台 kit）同等过滤，规则逐字一致（SS-FUNNEL-1222）：
//  - 隐私：Do Not Track / Global Privacy Control 的浏览器在 aggregate 模式下
//    不入网，只在页内队列留观察记录（privacySignal）；
//  - 自动化与测试标记：navigator.webdriver 或调用方带了测试标记（self_test、
//    is_test、qa_probe、probe、synthetic、test、mode=test/sandbox、livemode:
//    false、test_run_id 等）的事件打 probe:1 —— 照发照落库供 QA 读取，但
//    /api/_site/stats 的公开周结果把它剔除，自动化不混进真实报表。
function privacyBlocked(): boolean {
  try {
    const nav = navigator as Navigator & { doNotTrack?: string | null; msDoNotTrack?: string | null; globalPrivacyControl?: boolean };
    const win = window as Window & { doNotTrack?: string | null };
    return nav.doNotTrack === "1" || nav.doNotTrack === "yes" || nav.msDoNotTrack === "1" ||
      win.doNotTrack === "1" || nav.globalPrivacyControl === true;
  } catch {
    return false;
  }
}

function automated(): boolean {
  try {
    return (navigator as Navigator & { webdriver?: boolean }).webdriver === true;
  } catch {
    return false;
  }
}

const marked = (v: unknown) => v === 1 || v === true || (typeof v === "string" && /^(1|true)$/i.test(String(v).trim()));

function payloadProps(name: SiteEventName, props?: EventProps): EventProps {
  // Mirror the platform exclusion contract. Never forward QA run ids.
  const body: EventProps = { ...(props ?? {}) };
  if (automated() || [body.self_test, body.own_or_test, body.ownOrTest, body.is_test, body.qa_probe].some(marked) ||
    marked(body.probe) || marked(body.synthetic) || marked(body.test) ||
    body.livemode === false || body.livemode === 0 || /^(false|0)$/i.test(String(body.livemode).trim()) ||
    /^(test|sandbox)$/i.test(String(body.mode).trim()) || /^(probe|smoke|deploy_probe)_/i.test(name) ||
    [body.test_run_id, body.testRunId].some((value) => typeof value === "string" && value.trim())) body.probe = 1;
  else delete body.probe;
  delete body.test_run_id;
  delete body.testRunId;
  return body;
}

export function trackEvent(name: SiteEventName, props?: EventProps) {
  if (typeof window === "undefined") return;
  const path = new URL(document.URL).pathname;
  pushObserved(name, path);
  const body = payloadProps(name, props);
  if (privacyBlocked()) return; // aggregate 模式：这类浏览器不入网，与 kit 的 mayReport 一致
  const payload = JSON.stringify({ name, path, props: body });
  try {
    if (typeof navigator.sendBeacon === "function") {
      // sendBeacon 返回 false 表示瀏覽器拒絕排隊（佇列滿/離開頁面），此時仍要用 fetch 送達。
      const queued = navigator.sendBeacon(
        "/api/_site/events",
        new Blob([payload], { type: "application/json" }),
      );
      if (queued) return;
    }
  } catch {
    // 繼續走 fetch
  }
  try {
    void fetch("/api/_site/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // 靜默：統計失敗不影響訪客
  }
}
