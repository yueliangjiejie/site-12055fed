"use client";
// 訪問事件：每次進入頁面（含站內客戶端跳轉）向本站 Worker 的 /api/_site/events 記一條 page_view。
// 統一走 kit 的 pageView()（lib/shipsite-events.ts，SS-FUNNEL-1222 同一套規則）：
//  - 文件載入時的那一條由 worker.mjs 服務端注入的片段（backend/tracking-snippet.mjs）
//    發出，並留下 __shipsiteViewPath / __shipsitePageViews 守衛；kit 的 pageView()
//    對同一條路徑直接讓位，一次頁面瀏覽只有一條 page_view、不重複；
//  - 片段沒跑到（舊快取、CSP 擋住）時，由 kit 按同一條規則判定 entrance：
//    僅 referrer 主機異於本站、且導航類型不是 reload / back_forward 才記 entrance:true，
//    刷新與站內跳轉一律 false —— 不再由元件自己的掛載順序推 entrance。
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { pageView } from "@/lib/shipsite-events";

export default function PageViewTracker() {
  const pathname = usePathname();
  const lastPathRef = useRef<string | null>(null);
  useEffect(() => {
    if (!pathname || lastPathRef.current === pathname) return;
    lastPathRef.current = pathname;
    pageView(); // 同一路徑由片段守衛讓位；客戶端路由切換（pathname 變化）記一條
  }, [pathname]);
  return null;
}
