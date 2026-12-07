"use client";

import { useEffect } from "react";

// 字体加载标记：两个中文 webfont（self-host 的思源黑体/思源宋体）真正载入后，
// 在 <html> 上置 data-fonts-loaded="ok"（任一失败为 "no"）。
// 供验收复查字体是否真实加载，也方便诊断回退字体。
export default function FontsReady() {
  useEffect(() => {
    const root = document.documentElement;
    const mark = () => {
      try {
        const ok =
          document.fonts.check("16px 'Noto Sans SC'", "字") &&
          document.fonts.check("16px 'Noto Serif SC'", "字");
        root.dataset.fontsLoaded = ok ? "ok" : "no";
      } catch {
        root.dataset.fontsLoaded = "no";
      }
    };
    if (typeof document !== "undefined" && "fonts" in document && document.fonts?.ready) {
      document.fonts.ready.then(mark).catch(() => {
        root.dataset.fontsLoaded = "no";
      });
    } else {
      root.dataset.fontsLoaded = "no";
    }
  }, []);
  return null;
}
