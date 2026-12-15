"use client";
// 例盘按钮（客户端）：点首页横幅上的示例盘，向排盘工具发出载入事件并一键排出这张盘。
// 柱与盘面由服务端 HomePage 以 children 传入，按钮本身只负责派发事件。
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
        // 载入即滚回排盘工具，让读者把文中规则与刚排出的盘面逐条对照。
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
