// 正文裡的行內標記（[文字](連結) 與 **著重**）渲染成 React 節點。
// 凍結文案一律經由本渲染器（各頁面共享）輸出，不允許裸表示式：
// 裸輸出會把 [label](/path/) 的方括號原樣顯示給訪客。
// 服務端/客戶端都可用；不引入任何 HTML 注入。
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

/** 把一段長文按句號切成要點列表（不改一個字，只重排）。 */
export function splitSentences(body: string): string[] {
  return body
    .split(/(?<=。)/)
    .map((s) => s.trim())
    .filter(Boolean);
}
