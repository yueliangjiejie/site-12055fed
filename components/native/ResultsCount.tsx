"use client";
// 近 7 天真實結果數：讀本站 Worker 的 /api/_site/stats（由 shipsite_events 裡
// task_complete 記錄即時統計，工具真實跑到出結果才計一次）。只展示真實發生的數字，
// 不編造、不預估、不取整；介面不可用或數字沒拿到時整行不渲染，絕不顯示佔位數字。
import { useEffect, useState } from "react";

export default function ResultsCount() {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/_site/stats", { headers: { accept: "application/json" } })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { results_7d?: number }) => {
        if (alive && typeof data.results_7d === "number") setCount(data.results_7d);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  if (count === null) return null;
  return (
    <span data-results-7d={count}>
      近 7 天真實完成的排盤與報告：{count} 次（來自本站事件記錄）
    </span>
  );
}
