"use client";
// 站长的分析标签：仅生产构建（NEXT_PUBLIC_BUILD_ENV=production）安装，
// 预览与开发构建一律不渲染、不注入。标签的值全部读 lib/site-config.json 的
// analyticsTags —— 站长在设置里换 ID 不需要改代码。组件本身不渲染任何内容，
// 只在挂载后把各厂商的脚本补进 document.head。
//
// 每个厂商的引导代码（dataLayer、gtag、clarity 函数）用普通代码写在这里，
// 不用拼 script 文本；外链脚本用 document.createElement 追加。
import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

// 构建期内联：只有生产构建为 true（部署工作流以 NEXT_PUBLIC_BUILD_ENV=production 构建）。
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
