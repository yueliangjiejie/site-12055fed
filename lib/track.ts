"use client";
// 事件上报：访问 / 工具开始 / 工具完成 / 结果下载 都发到本站 Worker 的 /api/_site/events。
// 按 owner-accounts.md 的做法：事件同时推进 window.__shipsiteEvents（观察 STEPS 读它），
// 并用 sendBeacon（离开页面也能送达）POST 到本站 Worker，落 D1 的 shipsite_events。
// 统计不该打扰访客：失败静默。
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
      // sendBeacon 返回 false 表示浏览器拒绝排队（队列满/离开页面），此时仍要用 fetch 送达。
      const queued = navigator.sendBeacon(
        "/api/_site/events",
        new Blob([payload], { type: "application/json" }),
      );
      if (queued) return;
    }
  } catch {
    // 继续走 fetch
  }
  try {
    void fetch("/api/_site/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // 静默：统计失败不影响访客
  }
}
