"use client";
// 保存盘面：把结果区渲染出来的文字导成 .txt 下载，并记一条 result_download 事件。
// 取的是访客眼前那块结果（fromId 指向的元素）的实际文字，不另算一份，不会和盘面不一致。
import { trackEvent } from "@/lib/track";

export default function SaveChart({
  fromId,
  tool,
  filename,
  label,
}: {
  fromId: string;
  tool: string;
  filename: string;
  label: string;
}) {
  function save() {
    const el = document.getElementById(fromId);
    if (!el) return;
    const clone = el.cloneNode(true) as HTMLElement;
    clone.querySelectorAll("[data-save-ignore]").forEach((node) => node.remove());
    const text = (clone.innerText || "").trim();
    if (!text) return;
    const blob = new Blob([text + "\n"], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    // export 是漏斗的规范下载事件名，result_download 是站内沿用名，两条都记。
    trackEvent("export", { tool, format: "txt" });
    trackEvent("result_download", { tool, format: "txt" });
  }

  return (
    <div className="save-row" data-save-ignore>
      <button type="button" className="btn-ghost" onClick={save} data-tool-export={tool}>
        {label}
      </button>
      <span className="save-note">纯文本，便于保存与转发</span>
    </div>
  );
}
