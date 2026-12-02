"use client";
// 访问事件：每次进入页面（含站内跳转）向本站 Worker 的 /api/_site/events 记一条 page_view。
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackEvent } from "@/lib/track";

export default function PageViewTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname) return;
    let referrer = "";
    try {
      referrer = document.referrer ? new URL(document.referrer).host : "";
    } catch {
      referrer = "";
    }
    trackEvent("page_view", { referrer });
  }, [pathname]);
  return null;
}
