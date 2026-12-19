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

export function trackEvent(name: SiteEventName, props?: EventProps) {
  if (typeof window === "undefined") return;
  const path = new URL(document.URL).pathname;
  pushObserved(name, path);
  const payload = JSON.stringify({ name, path, props: props ?? {} });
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
