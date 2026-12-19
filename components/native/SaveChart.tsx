"use client";
// 儲存盤面：把結果區渲染出來的文字導成 .txt 下載，並記一條 result_download 事件。
// 取的是訪客眼前那塊結果（fromId 指向的元素）的實際文字，不另算一份，不會和盤面不一致。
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
    // export 是漏斗的規範下載事件名，result_download 是站內沿用名，兩條都記。
    trackEvent("export", { tool, format: "txt" });
    trackEvent("result_download", { tool, format: "txt" });
  }

  return (
    <div className="save-row" data-save-ignore>
      <button type="button" className="btn-ghost" onClick={save} data-tool-export={tool}>
        {label}
      </button>
      <span className="save-note">純文本，便於儲存與轉發</span>
    </div>
  );
}
