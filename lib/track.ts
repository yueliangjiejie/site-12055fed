"use client";
// 事件上報：本站自己的 trackEvent 統一委託平台量測 kit 的 track()
// （lib/shipsite-events.ts，SS-FUNNEL-1222 同一套規則，不再各自發送）：
//  - 隱私：Do Not Track / Global Privacy Control 的瀏覽器（aggregate 模式）不入網，
//    只在頁內 __shipsiteEvents 留觀察記錄（privacySignal）；
//  - 自動化與測試標記：navigator.webdriver 或調用方帶測試標記（self_test、is_test、
//    qa_probe、probe、synthetic、test、mode=test/sandbox、livemode:false、
//    test_run_id 等）的事件打 probe:1 —— 照發照落庫供 QA 讀取，但
//    /api/_site/stats 的公開周結果把它剔除，自動化不混進真實報表；
//  - attempt_id、site_version_id 歸因、firstPartyOnly 欄位剝離、同一步短時間內去重、
//    觀察隊列（__shipsiteEvents）與生產環境的 gtag/plausible 轉發，
//    全部由 kit 的 track() 完成（未標 kit:true，觀察行仍是非 kit 行）。
import { track } from "@/lib/shipsite-events";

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

export function trackEvent(name: SiteEventName, props?: EventProps) {
  if (typeof window === "undefined") return;
  // kit 的 track() 自會過濾欄位型別、標 probe、剝測試 id、記觀察行並決定入網與否。
  track(name, (props ?? {}) as Readonly<Record<string, string | number | boolean>>);
}
