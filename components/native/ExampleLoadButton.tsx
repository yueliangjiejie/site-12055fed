"use client";
// 例盤按鈕（客戶端）：點首頁橫幅上的示例盤，向排盤工具發出載入事件並一鍵排出這張盤。
// 柱與盤面由服務端 HomePage 以 children 傳入，按鈕本身只負責派發事件。
import type { ReactNode } from "react";

export default function ExampleLoadButton({
  detail,
  caption,
  children,
}: {
  detail: Record<string, string>;
  caption: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="example-load"
      onClick={() => {
        window.dispatchEvent(new CustomEvent("paipan:load-example", { detail }));
        // 載入即滾回排盤工具，讓讀者把文中規則與剛排出的盤面逐條對照。
        window.setTimeout(() => {
          document.getElementById("panel-bazi")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 150);
      }}
    >
      {children}
      <span className="example-caption">{caption}</span>
    </button>
  );
}
