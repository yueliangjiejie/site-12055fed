"use client";
// /?signin=not_configured：登入服務還沒開通時，/api/auth/google/start 把瀏覽器
// 送回首頁並帶上這個引數，首頁在這裡用一句正常說明（不是錯誤提示、不是 role="alert"）
// 告訴訪客登入尚未開通，並說明免費功能照常可用。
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
