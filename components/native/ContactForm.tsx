"use client";
// 联系表单：提交到本站 Worker 的 /api/_site/contact，状态行如实反馈是否存下。
import { useState, type FormEvent } from "react";
import type { UiStrings } from "@/lib/ui-strings";

export default function ContactForm({ strings }: { strings: UiStrings }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<{ kind: "idle" | "sending" | "ok" | "bad"; text: string }>({
    kind: "idle",
    text: "",
  });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !message.trim()) {
      setStatus({ kind: "bad", text: strings.contactNeedFields });
      return;
    }
    setStatus({ kind: "sending", text: strings.contactSending });
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), message: message.trim() }),
      });
      if (res.ok) {
        setStatus({ kind: "ok", text: strings.contactOk });
        setMessage("");
      } else {
        setStatus({ kind: "bad", text: strings.contactErr });
      }
    } catch {
      setStatus({ kind: "bad", text: strings.contactErr });
    }
  }

  return (
    <form className="contact-card" data-shipsite-contact noValidate onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="contact-email">{strings.contactEmail}</label>
        <input
          id="contact-email"
          className="text-input"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="contact-message">{strings.contactMessage}</label>
        <textarea
          id="contact-message"
          className="text-input"
          name="message"
          required
          placeholder={strings.phMessage}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>
      <div className="capability-actions">
        <button type="submit" className="btn-primary primary" disabled={status.kind === "sending"}>
          {status.kind === "sending" ? strings.contactSending : strings.contactSend}
        </button>
      </div>
      <p
        className={`contact-status ${status.kind === "ok" ? "ok" : status.kind === "bad" ? "bad" : ""}`}
        data-shipsite-status
        role="status"
        aria-live="polite"
      >
        {status.text}
      </p>
    </form>
  );
}
