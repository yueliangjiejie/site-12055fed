"use client";
// 站長的分析標籤：僅生產構建（NEXT_PUBLIC_BUILD_ENV=production）安裝，
// 預覽與開發構建一律不渲染、不注入。標籤的值全部讀 lib/site-config.json 的
// analyticsTags —— 站長在設定裡換 ID 不需要改程式碼。元件本身不渲染任何內容，
// 只在掛載後把各廠商的指令碼補進 document.head。
//
// 每個廠商的引導程式碼（dataLayer、gtag、clarity 函式）用普通程式碼寫在這裡，
// 不用拼 script 文本；外鏈指令碼用 document.createElement 追加。
import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

// 構建期內聯：只有生產構建為 true（部署工作流以 NEXT_PUBLIC_BUILD_ENV=production 構建）。
const IS_PRODUCTION = process.env.NEXT_PUBLIC_BUILD_ENV === "production";

type AnalyticsTagsConfig = {
  ga4?: string;
  clarity?: string;
  gtm?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string };
};

type GtagWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: (...args: unknown[]) => void;
};

export default function AnalyticsTags() {
  useEffect(() => {
    if (!IS_PRODUCTION) return;
    const tags = (siteConfig.analyticsTags ?? {}) as AnalyticsTagsConfig;
    const w = window as GtagWindow;

    const appendScript = (src: string, attrs: Record<string, string> = {}) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
      document.head.appendChild(script);
    };

    // Google Analytics 4（gtag.js）
    if (tags.ga4) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag(...args: unknown[]) {
        w.dataLayer!.push(args);
      };
      w.gtag("js", new Date());
      w.gtag("config", tags.ga4);
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
    }

    // Microsoft Clarity
    if (tags.clarity) {
      w.clarity =
        w.clarity ||
        function clarity(...args: unknown[]) {
          const q = (w.clarity as unknown as { q?: unknown[] }).q || [];
          (w.clarity as unknown as { q?: unknown[] }).q = q;
          q.push(args);
        };
      appendScript(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }

    // Google Tag Manager
    if (tags.gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }

    // Cloudflare Web Analytics
    if (tags.cloudflare) {
      appendScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }

    // Plausible
    if (tags.plausible?.src) {
      const attrs: Record<string, string> = {};
      if (tags.plausible.domain) attrs["data-domain"] = tags.plausible.domain;
      appendScript(tags.plausible.src, attrs);
    }
  }, []);
  return null;
}
