"use client";
// 近 7 天真实结果数：读本站 Worker 的 /api/_site/stats（由 shipsite_events 里
// task_complete 记录实时统计，工具真实跑到出结果才计一次）。只展示真实发生的数字，
// 不编造、不预估、不取整；接口不可用或数字没拿到时整行不渲染，绝不显示占位数字。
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
      近 7 天真实完成的排盘与报告：{count} 次（来自本站事件记录）
    </span>
  );
}
