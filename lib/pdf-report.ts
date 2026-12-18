// 點題報告 PDF 下載：把已生成的報告文本在瀏覽器本地排版為真正的 application/pdf 檔案。
// 零網路請求：中文字型在構建期從 Noto Sans SC（OFL）子集化後內嵌進包裡
// （scripts/build-pdf-font.mjs 生成的 lib/pdf-font-data.ts），排版用 pdf-lib；
// 點選「下載 PDF 報告」後拼好 Blob 直接觸發瀏覽器下載，不經過任何伺服器。
// 同一張盤 + 同一題 → 同樣的文本 → 位元組一致的 PDF（日期後設資料固定，不取當前時間）。
import { PDFDocument, rgb, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { PDF_FONT_BASE64, PDF_FONT_COVERED_CHARS } from "./pdf-font-data";

export interface PdfReport {
  topic: string;
  title: string;
  paragraphs: string[];
  sourceNote: string;
}

// A4 縱向（單位：磅）。
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 56;
const MARGIN_TOP = 66;
const MARGIN_BOTTOM = 66;
const TITLE_SIZE = 19;
const BODY_SIZE = 11.5;
const NOTE_SIZE = 10;

const INK = rgb(0.16, 0.14, 0.12);
const MUTED = rgb(0.45, 0.42, 0.38);

// 行首禁排（標點不落到行首）、行尾禁排（開引號開括號不留在行尾）。
const NO_LINE_START = new Set("，。、；：！？」』）〉》】〕”’…%~".split(""));
const NO_LINE_END = new Set("「『（〈《【〔“‘".split(""));

const COVERED = new Set([...PDF_FONT_COVERED_CHARS]);
const FALLBACK = COVERED.has("·") ? "·" : "-";

/** PDF 只畫內嵌字型裡有的字形：字集外的字（例如訪客手輸的生僻地名）換成「·」，不靜默丟字。 */
function toDrawable(text: string): string {
  let out = "";
  for (const ch of text.replace(/[\r\n\t]+/g, " ")) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp < 0x20) continue;
    out += cp <= 0x7e || COVERED.has(ch) ? ch : FALLBACK;
  }
  return out;
}

let fontBytesCache: Uint8Array | null = null;
function fontBytes(): Uint8Array {
  if (!fontBytesCache) {
    const bin = atob(PDF_FONT_BASE64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    fontBytesCache = bytes;
  }
  return fontBytesCache;
}

/** 逐字排寬換行，帶基本的中文避頭尾：標點懸掛行尾，開引號帶到下一行。 */
function wrapText(
  text: string,
  widthOf: (s: string) => number,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  let line = "";
  let lineWidth = 0;
  for (const ch of text) {
    const w = widthOf(ch);
    if (line === "" || lineWidth + w <= maxWidth || NO_LINE_START.has(ch)) {
      line += ch;
      lineWidth += w;
      continue;
    }
    if (line.length && NO_LINE_END.has(line[line.length - 1])) {
      let move = "";
      while (line.length && NO_LINE_END.has(line[line.length - 1])) {
        move = line[line.length - 1] + move;
        line = line.slice(0, -1);
      }
      lines.push(line);
      line = move + ch;
      lineWidth = widthOf(line);
    } else {
      lines.push(line);
      line = ch;
      lineWidth = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** 生成報告 PDF 的位元組（application/pdf）。內容 = 報告標題 + 逐段正文 + 來源說明。 */
export async function buildReportPdf(report: PdfReport): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(fontBytes(), { subset: false });

  const title = toDrawable(report.title) || "點題報告";
  const contentW = PAGE_W - MARGIN_X * 2;
  const widthAt = (s: string, size: number) => font.widthOfTextAtSize(s, size);

  const pages: PDFPage[] = [];
  let page = doc.addPage([PAGE_W, PAGE_H]);
  pages.push(page);
  let y = PAGE_H - MARGIN_TOP;

  for (const line of wrapText(title, (s) => widthAt(s, TITLE_SIZE), contentW)) {
    page.drawText(line, { x: MARGIN_X, y: y - TITLE_SIZE, size: TITLE_SIZE, font, color: INK });
    y -= TITLE_SIZE * 1.45;
  }
  y -= 10;
  page.drawLine({
    start: { x: MARGIN_X, y },
    end: { x: PAGE_W - MARGIN_X, y },
    thickness: 0.7,
    color: MUTED,
  });
  y -= 26;

  const drawParagraph = (raw: string, size: number) => {
    const text = toDrawable(raw);
    if (!text.trim()) {
      y -= size;
      return;
    }
    const lineHeight = size * 1.8;
    for (const line of wrapText(text, (s) => widthAt(s, size), contentW)) {
      if (y - lineHeight < MARGIN_BOTTOM) {
        page = doc.addPage([PAGE_W, PAGE_H]);
        pages.push(page);
        y = PAGE_H - MARGIN_TOP;
      }
      page.drawText(line, { x: MARGIN_X, y: y - size, size, font, color: INK });
      y -= lineHeight;
    }
    y -= size * 0.8;
  };

  for (const paragraph of report.paragraphs) drawParagraph(paragraph, BODY_SIZE);
  if (report.sourceNote) drawParagraph(report.sourceNote, NOTE_SIZE);

  const total = pages.length;
  for (let i = 0; i < total; i += 1) {
    const label = toDrawable(`第 ${i + 1} 頁 / 共 ${total} 頁`);
    const labelW = widthAt(label, 9);
    pages[i].drawText(label, {
      x: (PAGE_W - labelW) / 2,
      y: MARGIN_BOTTOM / 2 - 4,
      size: 9,
      font,
      color: MUTED,
    });
  }

  // 後設資料固定，不取當前時間：同一盤同一題匯出的 PDF 位元組一致。
  doc.setTitle(report.title);
  doc.setSubject("點題報告");
  doc.setCreator("八字算命線上排盤");
  doc.setProducer("pdf-lib");
  const fixed = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));
  doc.setCreationDate(fixed);
  doc.setModificationDate(fixed);

  return doc.save();
}

/** 把報告排版成 PDF 並觸發瀏覽器下載（Blob + <a download>，無伺服器參與）。 */
export async function downloadReportPdf(report: PdfReport): Promise<void> {
  const bytes = await buildReportPdf(report);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer as ArrayBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  const safe = report.title.replace(/[\\/:*?"<>|]+/g, "").trim() || "點題報告";
  anchor.download = `${safe}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
