"use client";
// 访问事件：每次进入页面（含站内客户端跳转）向本站 Worker 的 /api/_site/events 记一条 page_view。
// 文档加载时的那一条由 worker.mjs 服务端注入的 Shipsite 片段
// （backend/tracking-snippet.mjs）发出并守卫
// __shipsitePageViewSent，这里只在它之后接手客户端路由切换（每次 pathname 变化一条），
// 保证一次页面浏览只有一条 page_view、不重复。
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
    if (first && sent) return; // 文档片段已发过本次浏览的那一条
    trackEvent("page_view", { entrance: first, navigation: !first });
  }, [pathname]);
  return null;
}
