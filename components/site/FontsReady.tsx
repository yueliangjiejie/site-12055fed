"use client";

import { useEffect } from "react";

// 字型載入標記：兩個中文 webfont（self-host 的思源黑體/思源宋體）真正載入後，
// 在 <html> 上置 data-fonts-loaded="ok"（任一失敗為 "no"）。
// 供驗收復查字型是否真實載入，也方便診斷回退字型。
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
