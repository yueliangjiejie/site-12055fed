"use client";
// /?signin=not_configured：登录服务还没开通时，/api/auth/google/start 把浏览器
// 送回首页并带上这个参数，首页在这里用一句正常说明（不是错误提示、不是 role="alert"）
// 告诉访客登录尚未开通，并说明免费功能照常可用。
import { useEffect, useState } from "react";
import { uiStringsFor } from "@/lib/ui-strings";

export default function SigninNotice({ language }: { language?: string }) {
  const [state, setState] = useState<"idle" | "not_configured">("idle");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("signin") === "not_configured") setState("not_configured");
  }, []);

  if (state !== "not_configured") return null;
  const strings = uiStringsFor(language ?? "zh");
  return (
    <div className="container">
      <p className="signin-notice" data-signin-notice role="status">
        {strings.signinNotConfigured}
      </p>
    </div>
  );
}
