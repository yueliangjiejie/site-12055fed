// 正文里的行内标记（[文字](链接) 与 **着重**）渲染成 React 节点。
// 冻结文案一律经由本渲染器（各页面共享）输出，不允许裸表达式：
// 裸输出会把 [label](/path/) 的方括号原样显示给访客。
// 服务端/客户端都可用；不引入任何 HTML 注入。
import type { ReactNode } from "react";

const INLINE = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

export function RichText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  let key = 0;
  INLINE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = INLINE.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    if (match[1] !== undefined) {
      parts.push(<strong key={key++}>{match[1]}</strong>);
    } else {
      parts.push(
        <a key={key++} href={match[3]}>
          {match[2]}
        </a>,
      );
    }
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
