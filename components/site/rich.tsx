// 正文里的行内标记（目前只有 [文字](链接)）渲染成 React 节点。
// 服务端/客户端都可用；不引入任何 HTML 注入。
import type { ReactNode } from "react";

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

export function RichText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  LINK.lastIndex = 0;
  while ((match = LINK.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(
      <a key={match.index} href={match[2]}>
        {match[1]}
      </a>,
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

/** 把一段长文按句号切成要点列表（不改一个字，只重排）。 */
export function splitSentences(body: string): string[] {
  return body
    .split(/(?<=。)/)
    .map((s) => s.trim())
    .filter(Boolean);
}
