"use client";
// 訪問事件：每次進入頁面（含站內客戶端跳轉）向本站 Worker 的 /api/_site/events 記一條 page_view。
// 文件載入時的那一條由 worker.mjs 服務端注入的 Shipsite 片段
// （backend/tracking-snippet.mjs）發出並守衛
// __shipsitePageViewSent，這裡只在它之後接手客戶端路由切換（每次 pathname 變化一條），
// 保證一次頁面瀏覽只有一條 page_view、不重複。
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { trackEvent } from "@/lib/track";

export default function PageViewTracker() {
  const pathname = usePathname();
  const lastPathRef = useRef<string | null>(null);
  useEffect(() => {
    if (!pathname || lastPathRef.current === pathname) return;
    const first = lastPathRef.current === null;
    lastPathRef.current = pathname;
    const sent = (window as unknown as { __shipsitePageViewSent?: boolean }).__shipsitePageViewSent;
    if (first && sent) return; // 文件片段已發過本次瀏覽的那一條
    trackEvent("page_view", { entrance: first, navigation: !first });
  }, [pathname]);
  return null;
}
