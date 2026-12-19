"use client";
// 排盤工具區：三個本地排盤（八字 / 紫微 / 合婚）放在一張白卡的三個標籤頁裡，
// 「煩惱點題」（服務端生成）單獨一張卡放在頁面後段的點題區。
// 每個工具是一個 capability：data-capability + data-operation="tool-spec"，
// 狀態機 data-state: idle → working → success | error；結果在 data-tool-output，
// 錯誤在帶 的 [data-tool-error]；動作按鈕在 .capability-actions 裡。
// 輸入預設值 = 各工具第一個驗收樣例的值（開啟即可直接執行）。
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { computeBazi, CITY_LONGITUDE, type BaziErrorKey, type BaziResult } from "@/lib/bazi";
import { computeZiwei, type ZiweiResult } from "@/lib/ziwei";
import { computeHehun, type HehunResult } from "@/lib/hehun";
import { buildLocalReport, isFreeTopic, type PartnerContext } from "@/lib/dianba-report";
import { downloadReportPdf } from "@/lib/pdf-report";
import type { UiStrings } from "@/lib/ui-strings";
import { trackEvent } from "@/lib/track";
import SaveChart from "./SaveChart";

type ToolState = "idle" | "working" | "success" | "error";

const ERR_TEXT: Record<BaziErrorKey, keyof UiStrings> = {
  baziErrYear: "errYear",
  baziErrMonth: "errMonth",
  baziErrDay: "errDay",
  baziErrDate: "errDate",
  baziErrTime: "errTime",
  baziErrTimeFormat: "errTimeFormat",
  baziErrPlace: "errPlace",
  baziErrRange: "errRange",
};

function intOrNull(value: string): number {
  const text = value.trim();
  if (!text) return NaN;
  const n = Number(text);
  return Number.isFinite(n) ? Math.trunc(n) : NaN;
}

const CITY_NAMES = Object.keys(CITY_LONGITUDE);

/* ————— 結果小部件 ————— */

function PillarColumn({ role, gan, zhi, display, shiShen }: {
  role: string; gan: string; zhi: string; display: string; shiShen: string;
}) {
  return (
    <div className="pillar">
      <span className="pillar-role">{role}</span>
      <span className="pillar-tile gan">{gan}</span>
      <span className="pillar-tile zhi">{zhi}</span>
      <span className="pillar-label">{display}</span>
      <span className="pillar-shishen">{shiShen}</span>
    </div>
  );
}

function ElementsBar({ fiveElementsText, counts }: { fiveElementsText: string; counts: Record<string, number> }) {
  const cls: Record<string, string> = { 木: "el-mu", 火: "el-huo", 土: "el-tu", 金: "el-jin", 水: "el-shui" };
  return (
    <div className="elements-block">
      <p className="elements-line">{fiveElementsText}</p>
      <div className="elements-bar" aria-hidden="true">
        {Object.keys(counts).map((el) => (
          <span key={el} className={cls[el]} style={{ flexGrow: Math.max(counts[el], 0.4) }}>
            {el}{counts[el]}
          </span>
        ))}
      </div>
    </div>
  );
}

function BaziChart({ result, strings }: { result: BaziResult; strings: UiStrings }) {
  const pillars = [
    { role: strings.pillarYear, info: result.pillars.year },
    { role: strings.pillarMonth, info: result.pillars.month },
    { role: strings.pillarDay, info: result.pillars.day },
  ];
  return (
    <div className="result-enter result-enter--bazi">
      <div className="chart-head">
        <strong>{strings.fourPillars}</strong>
        <span>{result.lunarText}</span>
        <span>{strings.zodiacLine} {result.animal}</span>
        <span>{result.shiChenText}</span>
        <span>{result.trueSolarText}</span>
      </div>
      <div className="result-chart">
        {pillars.map(({ role, info }) => (
          <PillarColumn key={role} role={role} gan={info.gan} zhi={info.zhi} display={info.display} shiShen={info.shiShen ?? "日主"} />
        ))}
        {result.pillars.hour ? (
          <PillarColumn role={strings.pillarHour} gan={result.pillars.hour.gan} zhi={result.pillars.hour.zhi} display={result.pillars.hour.display} shiShen={result.pillars.hour.shiShen ?? "日主"} />
        ) : (
          <div className="pillar">
            <span className="pillar-role">{strings.pillarHour}</span>
            <span className="pillar-empty">時柱留空</span>
          </div>
        )}
      </div>
      <ElementsBar fiveElementsText={result.fiveElementsText} counts={result.fiveElements} />
      <div className="read-block">
        <h3>{strings.overviewTitle}</h3>
        <p>{result.overview}</p>
        <ul className="read-list">
          {(["year", "month", "day"] as const).map((key) => (
            <li key={key}>{result.pillars[key].sentence}</li>
          ))}
          {result.pillars.hour ? <li>{result.pillars.hour.sentence}</li> : null}
        </ul>
        {result.notes.length ? (
          <>
            <h3>{strings.notesTitle}</h3>
            <ul className="note-list">
              {result.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    </div>
  );
}

function ZiweiChart({ result, strings }: { result: ZiweiResult; strings: UiStrings }) {
  return (
    <div className="result-enter">
      <div className="chart-head">
        <strong>{result.lunarMonthText}</strong>
        <span>{result.soulPalaceLabel}</span>
        <span>{strings.fiveElementsLine} {result.fiveElements}</span>
        <span>{strings.soulLine} {result.soulStar}</span>
        <span>{strings.bodyLine} {result.bodyStar}</span>
      </div>
      <div className="palace-grid">
        {result.palaces.map((palace) => (
          <div className={`palace${palace.name === "命宮" ? " soul" : ""}`} key={palace.name}>
            <span className="palace-name">{palace.name} · {palace.branch}</span>
            <span className="palace-stars">{palace.stars.length ? palace.stars.join(" · ") : " "}</span>
            <span className="palace-sentence">{palace.sentence}</span>
          </div>
        ))}
      </div>
      {result.notes.length ? (
        <ul className="note-list">
          {result.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : null}
      <p className="upsell-line">{strings.upsellZiwei}</p>
    </div>
  );
}

function HehunView({ result, strings }: { result: HehunResult; strings: UiStrings }) {
  const side = (label: string, chart: BaziResult, cls: string) => (
    <div className={`duel-side ${cls}`}>
      <span className="duel-label">{label}</span>
      <div className="example-chart">
        <div className="pillar">
          <span className="pillar-role">{strings.pillarYear}</span>
          <span className="pillar-tile gan">{chart.pillars.year.gan}</span>
          <span className="pillar-tile zhi">{chart.pillars.year.zhi}</span>
        </div>
        <div className="pillar">
          <span className="pillar-role">{strings.pillarMonth}</span>
          <span className="pillar-tile gan">{chart.pillars.month.gan}</span>
          <span className="pillar-tile zhi">{chart.pillars.month.zhi}</span>
        </div>
        <div className="pillar">
          <span className="pillar-role">{strings.pillarDay}</span>
          <span className="pillar-tile gan">{chart.pillars.day.gan}</span>
          <span className="pillar-tile zhi">{chart.pillars.day.zhi}</span>
        </div>
        <div className="pillar">
          <span className="pillar-role">{strings.pillarHour}</span>
          <span className="pillar-tile gan">{chart.pillars.hour?.gan}</span>
          <span className="pillar-tile zhi">{chart.pillars.hour?.zhi}</span>
        </div>
      </div>
    </div>
  );
  return (
    <div className="result-enter result-enter--hehun">
      <div className="duel-grid">
        {side(result.a.label, result.a.chart, "a")}
        {side(result.b.label, result.b.chart, "b")}
      </div>
      <dl className="compare-list">
        <div><dt>{strings.ageGapLine}</dt><dd>{result.ageGapText}</dd></div>
        <div><dt>{strings.clashLine}</dt><dd>{result.clashText}</dd></div>
        <div><dt>{strings.relationLine}</dt><dd>{result.elementRelationText}</dd></div>
        <div><dt>{strings.hisElements}</dt><dd>{result.fiveTexts[0]}</dd></div>
        <div><dt>{strings.herElements}</dt><dd>{result.fiveTexts[1]}</dd></div>
      </dl>
      <div className="verdict-block">
        <h3>{strings.verdictTitle}</h3>
        <p>{result.verdict}</p>
      </div>
      <p className="upsell-line">{result.memberLine}</p>
    </div>
  );
}

/* ————— 主元件 ————— */

// 缺項提示用完整欄位名（表單標籤是「年/月/日/時/出生地」的短名，
// 列表框與彙總句裡用全名，訪客才知道要補哪一格）。
const BAZI_FIELD_NAMES: Record<string, string> = {
  "bazi-b-y": "出生年份",
  "bazi-b-m": "出生月份",
  "bazi-b-d": "出生日期",
  "bazi-b-t": "出生時間",
  "bazi-b-p": "出生地",
};

export default function PaipanTool({ strings, middleHead, phoneExample, only = false }: {
  strings: UiStrings; middleHead?: ReactNode; phoneExample?: ReactNode; only?: boolean;
}) {
  const [mode, setMode] = useState<"bazi" | "ziwei" | "hehun">("bazi");

  // 專題頁的按鈕帶 ?mode=hehun / ?mode=ziwei 進來，直接開啟對應的排盤面，
  // 訪客不必再自己找標籤（P13：內頁的入口落到它講的那件事上）。
  useEffect(() => {
    if (typeof window === "undefined") return;
    const wanted = new URLSearchParams(window.location.search).get("mode");
    if (wanted === "bazi" || wanted === "ziwei" || wanted === "hehun") {
      setMode(wanted);
      window.requestAnimationFrame(() => {
        document.getElementById("panel-" + wanted)?.scrollIntoView({ block: "start" });
      });
    }
  }, []);
  const tabOrder = ["bazi", "ziwei", "hehun"] as const;
  const tabIds = { bazi: "tab-bazi", ziwei: "tab-ziwei", hehun: "tab-hehun" } as const;
  const panelIds = { bazi: "panel-bazi", ziwei: "panel-ziwei", hehun: "panel-hehun" } as const;

  function onTablistKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const i = tabOrder.indexOf(mode);
    let next: (typeof tabOrder)[number] | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = tabOrder[(i + 1) % tabOrder.length];
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = tabOrder[(i + tabOrder.length - 1) % tabOrder.length];
    else if (event.key === "Home") next = tabOrder[0];
    else if (event.key === "End") next = tabOrder[tabOrder.length - 1];
    if (next) {
      event.preventDefault();
      setMode(next);
      document.getElementById(tabIds[next])?.focus();
    }
  }

  /* —— 八字 —— */
  const [b, setB] = useState({ y: "", m: "", d: "", t: "", u: "no", p: "" });
  const [baziShowErrors, setBaziShowErrors] = useState(false);
  const baziGaps: Array<{ id: string; label: string }> = [];
  if (!String(b.y).trim()) baziGaps.push({ id: "bazi-b-y", label: strings.labelYear });
  if (!String(b.m).trim()) baziGaps.push({ id: "bazi-b-m", label: strings.labelMonth });
  if (!String(b.d).trim()) baziGaps.push({ id: "bazi-b-d", label: strings.labelDay });
  if (!String(b.t).trim() && b.u !== "yes") baziGaps.push({ id: "bazi-b-t", label: strings.labelTime });
  const [baziState, setBaziState] = useState<ToolState>("idle");
  const [baziResult, setBaziResult] = useState<BaziResult | null>(null);
  const [baziError, setBaziError] = useState("");
  const baziMissing = [
    ["bazi-b-y", b.y.trim() === ""],
    ["bazi-b-m", b.m.trim() === ""],
    ["bazi-b-d", b.d.trim() === ""],
    ["bazi-b-t", b.u !== "yes" && b.t.trim() === ""],
  ].find(([, missing]) => missing)?.[0];

  function runBazi(event: FormEvent) {
    trackEvent("task_start", { tool: "bazi-paipan" });
    event.preventDefault();
    if (baziMissing) document.getElementById(baziMissing as string)?.focus();
    const outcome = computeBazi({
      year: intOrNull(b.y), month: intOrNull(b.m), day: intOrNull(b.d),
      time: b.t, hourUnknown: b.u === "yes", place: b.p,
    }, { requirePlace: false });
    if (!outcome.ok) {
      setBaziState("error");
      setBaziResult(null);
      setBaziError(strings[ERR_TEXT[outcome.error]] ?? strings.dianbaFailed);
      return;
    }
    setBaziResult(outcome.result);
    setBaziError("");
    setBaziState("success");
    trackEvent("task_complete", { tool: "bazi-paipan" });
  }

  // 結果核對後自願把這張盤帶入雙人合盤當第一人：只寫本機 sessionStorage，生辰不進網址。
  const [carriedToHepan, setCarriedToHepan] = useState(false);
  function carryToHepan() {
    try {
      window.sessionStorage.setItem("hepan-first-person", JSON.stringify({ y: b.y, m: b.m, d: b.d, t: b.u === "yes" ? "" : b.t, p: b.p }));
      setCarriedToHepan(true);
    } catch { /* 隱私模式等：靜默略過 */ }
  }
  // 改生辰／出生地後舊盤不再對應輸入：隱藏舊結果，並把剛帶入、還沒被合盤頁
  // 讀取的 hepan-first-person 一併清掉，避免舊生辰被帶到雙人合盤。
  function resetBaziOutput() {
    setBaziResult(null);
    setBaziError("");
    setBaziState("idle");
    if (carriedToHepan) {
      setCarriedToHepan(false);
      try { window.sessionStorage.removeItem("hepan-first-person"); } catch { /* 隱私模式等 */ }
    }
  }

  // 例盤一鍵載入：點首頁橫幅的示例盤（或手機端下方示例）即填入並排出這張盤。
  useEffect(() => {
    function loadExample(event: Event) {
      const detail = (event as CustomEvent<{ y: string; m: string; d: string; t: string; u: string; p: string }>).detail;
      if (!detail) return;
      setMode("bazi");
      setB(detail);
      const outcome = computeBazi({
        year: intOrNull(detail.y),
        month: intOrNull(detail.m),
        day: intOrNull(detail.d),
        time: detail.t,
        hourUnknown: detail.u === "yes",
        place: detail.p,
      });
      if (outcome.ok) {
        setBaziError("");
        setBaziResult(outcome.result);
        setBaziState("success");
    trackEvent("task_complete", { tool: "bazi-paipan" });
      } else {
        setBaziState("error");
        setBaziResult(null);
        setBaziError(strings[ERR_TEXT[outcome.error]] ?? strings.dianbaFailed);
      }
    }
    window.addEventListener("paipan:load-example", loadExample);
    return () => window.removeEventListener("paipan:load-example", loadExample);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);



  /* —— 紫微 —— */
  const [z, setZ] = useState({ y: "", m: "", d: "", t: "" });
  const [ziweiState, setZiweiState] = useState<ToolState>("idle");
  const [ziweiResult, setZiweiResult] = useState<ZiweiResult | null>(null);
  const [ziweiError, setZiweiError] = useState("");
  const ziweiMissing = [
    ["ziwei-z-y", z.y.trim() === ""],
    ["ziwei-z-m", z.m.trim() === ""],
    ["ziwei-z-d", z.d.trim() === ""],
    ["ziwei-z-t", z.t.trim() === ""],
  ].find(([, missing]) => missing)?.[0];

  function runZiwei(event: FormEvent) {
    trackEvent("task_start", { tool: "ziwei-paipan" });
    event.preventDefault();
    if (ziweiMissing) document.getElementById(ziweiMissing as string)?.focus();
    const outcome = computeZiwei(intOrNull(z.y), intOrNull(z.m), intOrNull(z.d), z.t);
    if (!outcome.ok) {
      setZiweiState("error");
      setZiweiResult(null);
      setZiweiError(strings[ERR_TEXT[outcome.error]] ?? strings.dianbaFailed);
      return;
    }
    setZiweiResult(outcome.result);
    setZiweiError("");
    setZiweiState("success");
    trackEvent("task_complete", { tool: "ziwei-paipan" });
  }

  /* —— 合婚 —— */
  const [pair, setPair] = useState({ ay: "", am: "", ad: "", at: "", by: "", bm: "", bd: "", bt: "" });
  const [hehunState, setHehunState] = useState<ToolState>("idle");
  const [hehunResult, setHehunResult] = useState<HehunResult | null>(null);
  const [hehunError, setHehunError] = useState("");
  const hehunMissing = [
    ["hehun-a-y", pair.ay.trim() === ""],
    ["hehun-a-m", pair.am.trim() === ""],
    ["hehun-a-d", pair.ad.trim() === ""],
    ["hehun-a-t", pair.at.trim() === ""],
    ["hehun-b-y", pair.by.trim() === ""],
    ["hehun-b-m", pair.bm.trim() === ""],
    ["hehun-b-d", pair.bd.trim() === ""],
    ["hehun-b-t", pair.bt.trim() === ""],
  ].find(([, missing]) => missing)?.[0];

  function runHehun(event: FormEvent) {
    trackEvent("task_start", { tool: "hehun-paipan" });
    event.preventDefault();
    if (hehunMissing) document.getElementById(hehunMissing as string)?.focus();
    const mk = (y: string, m: string, d: string, t: string) => ({
      year: intOrNull(y), month: intOrNull(m), day: intOrNull(d), time: t, hourUnknown: false, place: "",
    });
    const outcome = computeHehun(mk(pair.ay, pair.am, pair.ad, pair.at), mk(pair.by, pair.bm, pair.bd, pair.bt));
    if (!outcome.ok) {
      setHehunState("error");
      setHehunResult(null);
      setHehunError(strings[ERR_TEXT[outcome.error]] ?? strings.dianbaFailed);
      return;
    }
    setHehunResult(outcome.result);
    setHehunError("");
    setHehunState("success");
    trackEvent("task_complete", { tool: "hehun-paipan" });
  }

  /* —— 煩惱點題（服務端）—— */
  const [topic, setTopic] = useState("合婚");
  const [dianbaState, setDianbaState] = useState<ToolState>("idle");
  const [dianbaMessage, setDianbaMessage] = useState("");
  const [dianbaBlocker, setDianbaBlocker] = useState<string | null>(null);
  const [report, setReport] = useState<{ topic: string; title: string; paragraphs: string[]; sourceNote: string } | null>(null);
  const [stage, setStage] = useState(0);
  // PDF 下載：報告渲染完成後出現；下載在瀏覽器本地拼出 application/pdf 檔案。
  const [pdfState, setPdfState] = useState<"idle" | "working" | "done" | "error">("idle");

  // 合婚頁已排過對方盤時，把對方要點帶進本地合婚/複合報告（全部本機 state，不發請求）。
  const partnerFromHehun = (): PartnerContext | null =>
    hehunResult
      ? {
          ageGapText: hehunResult.ageGapText,
          clashText: hehunResult.clashText,
          relationText: hehunResult.elementRelationText,
        }
      : null;

  async function handleDownloadPdf() {
    if (!report || pdfState === "working") return;
    setPdfState("working");
    try {
      await downloadReportPdf(report);
      setPdfState("done");
      // 檔案真實落盤後才記：export 是漏斗的規範下載事件名，result_download 是站內沿用名。
      trackEvent("export", { tool: "dianba-report", format: "pdf" });
      trackEvent("result_download", { tool: "dianba-report", format: "pdf" });
    } catch {
      setPdfState("error");
    }
  }

  async function runDianba() {
    trackEvent("task_start", { tool: "dianba-report" });
    const chart = computeBazi({
      year: intOrNull(b.y), month: intOrNull(b.m), day: intOrNull(b.d),
      time: b.t, hourUnknown: b.u === "yes", place: b.p,
    }, { requirePlace: false });
    if (!chart.ok) {
      setDianbaState("error");
      setDianbaMessage(strings[ERR_TEXT[chart.error]] ?? strings.dianbaFailed);
      return;
    }
    setDianbaBlocker(null);
    setReport(null);
    setPdfState("idle");
    if (isFreeTopic(topic)) {
      // 免費題目：本地解讀版直接在瀏覽器生成——零網路請求、不計次數（免費檔零成本）。
      const local = buildLocalReport(topic, chart.result, partnerFromHehun());
      setReport({ topic, title: local.title, paragraphs: local.paragraphs, sourceNote: local.sourceNote });
      setDianbaMessage("");
      setDianbaState("success");
      trackEvent("task_complete", { tool: "dianba-report" });
      return;
    }
    // 財運：雲端深度報告是會員項，服務端校驗登入與 60 次/月額度；未登入答 401。
    setDianbaMessage("");
    setDianbaState("working");
    const timer = setInterval(() => setStage((s) => Math.min(s + 1, 2)), 1800);
    try {
      const res = await fetch("/api/report/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          topic,
          chart: chart.result.chartJson,
          birth: { year: b.y, month: b.m, day: b.d, time: b.t, hourUnknown: b.u === "yes", place: b.p },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; detail?: string; report?: string };
      if (res.status === 503 && data.error === "api_key_missing") {
        setDianbaBlocker("api_key_missing");
        setDianbaState("error");
        trackEvent("task_error", { tool: "dianba-report", reason: "api_key_missing" });
        setDianbaMessage(strings.notConnected);
      } else if (res.status === 401) {
        setDianbaBlocker("member");
        setDianbaState("error");
        trackEvent("task_error", { tool: "dianba-report", reason: "member" });
        setDianbaMessage(strings.loginToReport);
      } else if (res.status === 402 || res.status === 429) {
        setDianbaBlocker("quota");
        setDianbaState("error");
        trackEvent("task_error", { tool: "dianba-report", reason: "quota" });
        setDianbaMessage(strings.quotaExhausted);
      } else if (!res.ok || !data.report) {
        setDianbaState("error");
        setDianbaMessage(strings.dianbaFailed + (data.detail ? `（${data.detail}）` : ""));
      } else {
        const paragraphs = data.report.split(/\n+/).map((s) => s.trim()).filter(Boolean);
        setReport({
          topic,
          title: `${topic}點題報告（雲端版）`,
          paragraphs,
          sourceNote: "雲端深度報告由大模型只讀這張盤的結構化資料撰寫，排盤本身不含 AI；屬會員項，按每月 60 次計額。",
        });
        setDianbaState("success");
        trackEvent("task_complete", { tool: "dianba-report" });
      }
    } catch {
      setDianbaState("error");
      setDianbaMessage(strings.dianbaFailed);
      trackEvent("task_error", { tool: "dianba-report", reason: "network" });
    } finally {
      clearInterval(timer);
    }
  }

  /* —— 渲染 —— */
  // 切換標籤後滾動到對應面板（面板用 hidden 收起，須等重渲染後再滾）。
  const touchedMode = useRef(false);
  useEffect(() => {
    if (!touchedMode.current) {
      touchedMode.current = true;
      return;
    }
    document.getElementById(panelIds[mode])?.scrollIntoView({ block: "start" });
  }, [mode]);
  const tab = (key: (typeof tabOrder)[number], label: string) => (
    <button
      type="button"
      id={tabIds[key]}
      className="mode-tab"
      aria-controls={panelIds[key]}
      onClick={() => setMode(key)}
    >
      {label}
    </button>
  );

  return (
    <>
      <section className="container tool-section" id="paipan" aria-label={strings.toolCardTitle}>
        <div className="tool-card">
          {only ? null : (
            <div className="mode-tabs" role="group" aria-label={strings.modeTablist}>
              {tab("bazi", strings.modeBazi)}
              {tab("ziwei", strings.modeZiwei)}
              {tab("hehun", strings.modeHehun)}
            </div>
          )}

          {/* —— 八字排盤 —— */}
          <div data-instrument="bazi-paipan" id={panelIds.bazi} className="capability-panel" role="group" aria-label={strings.modeBazi} hidden={only ? false : mode !== "bazi"}>
            <section className="capability" data-capability="bazi-paipan" data-operation="tool-spec" data-state={baziState}>
              <form
                id="bazi-form"
                noValidate
                onSubmit={(e) => {
                  if (baziGaps.length > 0) {
                    e.preventDefault();
                    setBaziShowErrors(true);
                    setBaziResult(null);
                    setBaziState("error");
                    setBaziError("");
                    document.getElementById(baziGaps[0].id)?.focus();
                    return;
                  }
                  setBaziShowErrors(false);
                  runBazi(e);
                }}
              >
                <div className="field-grid">
                  <div className="field span-2">
                    <label htmlFor="bazi-b-y">{strings.labelYear}</label>
                    <input id="bazi-b-y" className="text-input" data-tool-input="b-y" type="number" inputMode="numeric" min={1901} max={2050} aria-invalid={baziShowErrors && !String(b.y).trim()} aria-describedby={baziShowErrors && !String(b.y).trim() ? "bazi-b-y-err" : undefined} placeholder={strings.phYear} value={b.y} onChange={(e) => { setB({ ...b, y: e.target.value }); resetBaziOutput(); }} />
                    {baziShowErrors && !String(b.y).trim() ? <p className="field-error" id="bazi-b-y-err">請填寫出生年份，如 1992</p> : null}
                  </div>
                  <div className="field span-2">
                    <label htmlFor="bazi-b-m">{strings.labelMonth}</label>
                    <input id="bazi-b-m" className="text-input" data-tool-input="b-m" type="number" inputMode="numeric" min={1} max={12} aria-invalid={baziShowErrors && !String(b.m).trim()} aria-describedby={baziShowErrors && !String(b.m).trim() ? "bazi-b-m-err" : undefined} placeholder={strings.phMonth} value={b.m} onChange={(e) => { setB({ ...b, m: e.target.value }); resetBaziOutput(); }} />
                    {baziShowErrors && !String(b.m).trim() ? <p className="field-error" id="bazi-b-m-err">請填寫出生月份，1–12</p> : null}
                  </div>
                  <div className="field span-2">
                    <label htmlFor="bazi-b-d">{strings.labelDay}</label>
                    <input id="bazi-b-d" className="text-input" data-tool-input="b-d" type="number" inputMode="numeric" min={1} max={31} aria-invalid={baziShowErrors && !String(b.d).trim()} aria-describedby={baziShowErrors && !String(b.d).trim() ? "bazi-b-d-err" : undefined} placeholder={strings.phDay} value={b.d} onChange={(e) => { setB({ ...b, d: e.target.value }); resetBaziOutput(); }} />
                    {baziShowErrors && !String(b.d).trim() ? <p className="field-error" id="bazi-b-d-err">請填寫出生日期，1–31</p> : null}
                  </div>
                  <div className="field span-3">
                    <label htmlFor="bazi-b-t">{strings.labelTime}</label>
                    <input id="bazi-b-t" className="text-input" data-tool-input="b-t" type="text" inputMode="numeric" aria-invalid={baziShowErrors && !String(b.t).trim() && b.u !== "yes"} aria-describedby={baziShowErrors && !String(b.t).trim() && b.u !== "yes" ? "bazi-b-t-err" : undefined} placeholder={strings.phTime} value={b.t} onChange={(e) => { setB({ ...b, t: e.target.value }); resetBaziOutput(); }} />
                    {baziShowErrors && !String(b.t).trim() && b.u !== "yes" ? <p className="field-error" id="bazi-b-t-err">請填寫出生時間，如 13:30；確實不知道就把右邊選成「不確定」</p> : null}
                  </div>
                  <div className="span-6">
                    <details className="tool-more">
                      <summary>{strings.moreOptions}</summary>
                      <div className="field-grid tool-more-grid">
                        <div className="field span-3">
                          <label htmlFor="bazi-b-u">{strings.labelUnknown}</label>
                          <select id="bazi-b-u" className="select" data-tool-input="b-u" value={b.u} onChange={(e) => { setB({ ...b, u: e.target.value }); resetBaziOutput(); }}>
                            <option value="no">{strings.optUnknownNo}</option>
                            <option value="yes">{strings.optUnknownYes}</option>
                          </select>
                        </div>
                        <div className="field span-6">
                          <label htmlFor="bazi-b-p">{strings.labelPlace} <span className="label-hint">{strings.hintPlaceShort}</span></label>
                          <input id="bazi-b-p" className="text-input" data-tool-input="b-p" type="text" list="city-longitudes" placeholder={strings.phPlace} value={b.p} onChange={(e) => { setB({ ...b, p: e.target.value }); resetBaziOutput(); }} />
                          <datalist id="city-longitudes">
                            {CITY_NAMES.map((city) => (
                              <option value={city} key={city} />
                            ))}
                          </datalist>
                        </div>
                      </div>
                    </details>
                  </div>
                </div>
                {baziShowErrors && baziGaps.length > 0 ? (
                  <p className="form-error-summary" role="alert">
                    請填寫{baziGaps.map((g) => BAZI_FIELD_NAMES[g.id] ?? g.label).join("、")}後再點「開始排盤」。
                  </p>
                ) : null}
                <div className="capability-actions">
                  <button type="submit" className="btn-primary primary" data-tool-primary data-jtbd-action>
                    {strings.runBazi}
                  </button>
                </div>
              </form>
              <div className="result-shell" data-tool-output aria-live="polite">
                {baziState === "error" && baziError ? <p className="result-error" data-tool-error>{baziError}</p> : null}
                {baziState === "success" && baziResult ? (<div id="bazi-result" data-shipsite-task-complete><BaziChart result={baziResult} strings={strings} /><SaveChart fromId="bazi-result" tool="bazi-paipan" filename="bazi-pan.txt" label={strings.saveChart} />{carriedToHepan ? <p className="result-hint">已帶入為第一人——<a className="quiet-link" href="/hepan/">到雙人合盤核對</a>；生辰只存在這台裝置，不進網址。</p> : <button type="button" className="btn-ghost" onClick={carryToHepan}>自願帶入雙人合盤（第一人）</button>}</div>) : null}
                {baziState === "idle" ? <p className="result-hint">{strings.beforeRunBazi}</p> : null}
              </div>
            </section>
          </div>

          {only ? null : (
          <>
          {/* —— 紫微斗數 —— */}
          <div data-instrument="ziwei-paipan" id={panelIds.ziwei} className="capability-panel" role="group" aria-labelledby={tabIds.ziwei} hidden={mode !== "ziwei"}>
            <section className="capability" data-capability="ziwei-paipan" data-operation="tool-spec" data-state={ziweiState}>
              <form id="ziwei-form" noValidate onSubmit={runZiwei}>
                <div className="field-grid">
                  <div className="field span-2">
                    <label htmlFor="ziwei-z-y">{strings.labelZiweiYear}</label>
                    <input id="ziwei-z-y" className="text-input" data-tool-input="z-y" type="number" inputMode="numeric" min={1901} max={2050} placeholder={strings.phYear} value={z.y} onChange={(e) => setZ({ ...z, y: e.target.value })} />
                  </div>
                  <div className="field span-2">
                    <label htmlFor="ziwei-z-m">{strings.labelZiweiMonth}</label>
                    <input id="ziwei-z-m" className="text-input" data-tool-input="z-m" type="number" inputMode="numeric" min={1} max={12} placeholder={strings.phMonth} value={z.m} onChange={(e) => setZ({ ...z, m: e.target.value })} />
                  </div>
                  <div className="field span-2">
                    <label htmlFor="ziwei-z-d">{strings.labelZiweiDay}</label>
                    <input id="ziwei-z-d" className="text-input" data-tool-input="z-d" type="number" inputMode="numeric" min={1} max={31} placeholder={strings.phDay} value={z.d} onChange={(e) => setZ({ ...z, d: e.target.value })} />
                  </div>
                  <div className="field span-6">
                    <label htmlFor="ziwei-z-t">{strings.labelZiweiTime}</label>
                    <input id="ziwei-z-t" className="text-input" data-tool-input="z-t" type="text" inputMode="numeric" placeholder={strings.phTime} value={z.t} onChange={(e) => setZ({ ...z, t: e.target.value })} />
                    <p className="hint">{strings.hintZiweiTime} {strings.lunarAutoNote}</p>
                  </div>
                </div>
                <div className="capability-actions">
                  <button type="submit" className="btn-primary primary" data-tool-primary data-jtbd-action>
                    {strings.runZiwei}
                  </button>
                </div>
              </form>
              <div className="result-shell" data-tool-output aria-live="polite">
                {ziweiState === "error" ? <p className="result-error" data-tool-error>{ziweiError}</p> : null}
                {ziweiState === "success" && ziweiResult ? (<div id="ziwei-result" data-shipsite-task-complete><ZiweiChart result={ziweiResult} strings={strings} /><SaveChart fromId="ziwei-result" tool="ziwei-paipan" filename="ziwei-pan.txt" label={strings.saveChart} /></div>) : null}
                {ziweiState === "idle" ? <p className="result-hint">{strings.beforeRunZiwei}</p> : null}
              </div>
            </section>
          </div>

          {/* —— 八字合婚 —— */}
          <div data-instrument="hehun-paipan" id={panelIds.hehun} className="capability-panel" role="group" aria-labelledby={tabIds.hehun} hidden={mode !== "hehun"}>
            <section className="capability" data-capability="hehun-paipan" data-operation="tool-spec" data-state={hehunState}>
              <form id="hehun-form" noValidate onSubmit={runHehun}>
                <fieldset className="group-pair">
                  <div>
                    <span className="group-title">{strings.groupA}</span>
                    <div className="group-fields">
                      <div className="field">
                        <label htmlFor="hehun-a-y">{strings.labelYear}</label>
                        <input id="hehun-a-y" className="text-input" data-tool-input="a-y" type="number" inputMode="numeric" min={1901} max={2050} placeholder={strings.phYear} value={pair.ay} onChange={(e) => setPair({ ...pair, ay: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor="hehun-a-m">{strings.labelMonth}</label>
                        <input id="hehun-a-m" className="text-input" data-tool-input="a-m" type="number" inputMode="numeric" min={1} max={12} placeholder={strings.phMonth} value={pair.am} onChange={(e) => setPair({ ...pair, am: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor="hehun-a-d">{strings.labelDay}</label>
                        <input id="hehun-a-d" className="text-input" data-tool-input="a-d" type="number" inputMode="numeric" min={1} max={31} placeholder={strings.phDay} value={pair.ad} onChange={(e) => setPair({ ...pair, ad: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor="hehun-a-t">{strings.labelTime}</label>
                        <input id="hehun-a-t" className="text-input" data-tool-input="a-t" type="text" inputMode="numeric" placeholder={strings.phTime} value={pair.at} onChange={(e) => setPair({ ...pair, at: e.target.value })} />
                      </div>
                    </div>
                  </div>
                  <div>
                    <span className="group-title">{strings.groupB}</span>
                    <div className="group-fields">
                      <div className="field">
                        <label htmlFor="hehun-b-y">{strings.labelYear}</label>
                        <input id="hehun-b-y" className="text-input" data-tool-input="b-y" type="number" inputMode="numeric" min={1901} max={2050} placeholder={strings.phYear} value={pair.by} onChange={(e) => setPair({ ...pair, by: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor="hehun-b-m">{strings.labelMonth}</label>
                        <input id="hehun-b-m" className="text-input" data-tool-input="b-m" type="number" inputMode="numeric" min={1} max={12} placeholder={strings.phMonth} value={pair.bm} onChange={(e) => setPair({ ...pair, bm: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor="hehun-b-d">{strings.labelDay}</label>
                        <input id="hehun-b-d" className="text-input" data-tool-input="b-d" type="number" inputMode="numeric" min={1} max={31} placeholder={strings.phDay} value={pair.bd} onChange={(e) => setPair({ ...pair, bd: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor="hehun-b-t">{strings.labelTime}</label>
                        <input id="hehun-b-t" className="text-input" data-tool-input="b-t" type="text" inputMode="numeric" placeholder={strings.phTime} value={pair.bt} onChange={(e) => setPair({ ...pair, bt: e.target.value })} />
                      </div>
                    </div>
                  </div>
                </fieldset>
                <div className="capability-actions">
                  <button type="submit" className="btn-primary primary" data-tool-primary data-jtbd-action>
                    {strings.runHehun}
                  </button>
                </div>
              </form>
              <div className="result-shell" data-tool-output aria-live="polite">
                {hehunState === "error" ? <p className="result-error" data-tool-error>{hehunError}</p> : null}
                {hehunState === "success" && hehunResult ? (
                  <div id="hehun-result" data-shipsite-task-complete>
                    <HehunView result={hehunResult} strings={strings} />
                    <SaveChart fromId="hehun-result" tool="hehun-paipan" filename="hehun-pan.txt" label={strings.saveChart} />
                  </div>
                ) : null}
                {hehunState === "idle" ? <p className="result-hint">{strings.beforeRunHehun}</p> : null}
              </div>
            </section>
          </div>
          </>
          )}
        </div>
        <p className="privacy-strip">
          {only
            ? "排盤在你的裝置上完成。選擇帶入合盤時，生辰會暫存在這個分頁，讀取後即清除。"
            : strings.privacyNote}
        </p>
        {/* 示例與授權說明移到排盤卡下方：首屏只留輸入、開始與「更多選項」。 */}
        {only ? null : mode === "bazi" ? (
          <div className="example-row">
            <button type="button" className="btn-ghost example-btn" data-shipsite-example
              onClick={() => {
                setB({ y: "2000", m: "1", d: "1", t: "12:00", u: "no", p: "北京" });
                requestAnimationFrame(() => (document.getElementById("bazi-form") as HTMLFormElement | null)?.requestSubmit());
              }}>
              {strings.exampleLoad}
            </button>
            <p className="example-credit" data-shipsite-example-credit>
              {strings.exampleCaption}
              <a href="https://creativecommons.org/publicdomain/zero/1.0/" rel="license noopener" target="_blank">CC0 1.0 公有領域</a>
              {strings.exampleCaptionTail}
            </p>
          </div>
        ) : mode === "ziwei" ? (
          <div className="example-row">
            <button type="button" className="btn-ghost example-btn" data-shipsite-example
              onClick={() => {
                setZ({ y: "2000", m: "1", d: "1", t: "12:00" });
                requestAnimationFrame(() => (document.getElementById("ziwei-form") as HTMLFormElement | null)?.requestSubmit());
              }}>
              {strings.exampleLoad}
            </button>
            <p className="example-credit" data-shipsite-example-credit>{strings.exampleCaptionZiwei}</p>
          </div>
        ) : (
          <div className="example-row">
            <button type="button" className="btn-ghost example-btn" data-shipsite-example
              onClick={() => {
                setPair({ ay: "2000", am: "1", ad: "1", at: "12:00", by: "1988", bm: "8", bd: "13", bt: "14:00" });
                requestAnimationFrame(() => (document.getElementById("hehun-form") as HTMLFormElement | null)?.requestSubmit());
              }}>
              {strings.exampleLoad}
            </button>
            <p className="example-credit" data-shipsite-example-credit>{strings.exampleCaptionHehun}</p>
          </div>
        )}
        {phoneExample}
      </section>

      {middleHead}

      {only ? null : (
      <section id="dianba" className="container" aria-label={strings.dianbaTitle} style={{ paddingBottom: "clamp(44px, 6vw, 84px)" }}>
        <div data-instrument="dianba-report">
          <section className="capability dianba-card" data-capability="dianba-report" data-operation="tool-spec" data-state={dianbaState}>
            <div className="tool-card-top">
              <h3 style={{ fontSize: 20, margin: 0 }}>{strings.dianbaTitle}</h3>
              <p className="tool-lead">{strings.dianbaIntro}</p>
            </div>
            <div className="dianba-row">
              <div className="field">
                <label htmlFor="dianba-topic">{strings.topicLabel}</label>
                <select id="dianba-topic" className="select" data-tool-input="topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
                  <option value="合婚">{strings.topicMarriage}</option>
                  <option value="複合">{strings.topicRekindle}</option>
                  <option value="子女緣">{strings.topicChildren}</option>
                  <option value="流年">{strings.topicYear}</option>
                  <option value="財運">{strings.topicWealth}</option>
                </select>
              </div>
              <div className="capability-actions">
                <button type="button" className="btn-primary primary" onClick={runDianba} disabled={dianbaState === "working"} data-tool-primary data-jtbd-action>
                  {dianbaState === "working" ? strings.workingDianba : strings.runDianba}
                </button>
              </div>
            </div>
            <p className="hint" style={{ marginTop: 12 }}>
              {strings.quotaNote}{" "}
              <a href="#topic-reports">{strings.topicCatalogLink}</a>
            </p>
            {dianbaState === "working" ? (
              <div className="progress-row">
                <progress max={100} value={stage === 0 ? 25 : stage === 1 ? 60 : 85} aria-label={strings.workingDianba} />
                <span>{stage === 0 ? strings.stepReadChart : stage === 1 ? strings.stepOrganize : strings.stepWrite}</span>
              </div>
            ) : null}
            <div className="result-shell" data-tool-output aria-live="polite" style={{ borderTop: 0, paddingTop: 0, marginTop: 14 }}>
              {dianbaBlocker && dianbaState !== "working" ? (
                <div className="result-note result-gate" data-tool-gate={dianbaBlocker} data-tool-blocker={dianbaBlocker} data-shipsite-paywall data-shipsite-moment="limit" data-shipsite-offer="membership-monthly">
                  <p>{dianbaMessage}</p>
                  <p className="result-gate-links"><a href="/pricing/" data-shipsite-cta data-shipsite-moment="limit" data-shipsite-offer="membership-monthly">{strings.seePlans}</a></p>
                </div>
              ) : null}
              {dianbaState === "error" && !dianbaBlocker ? <p className="result-error" data-tool-error>{dianbaMessage}</p> : null}
              {dianbaState === "success" && report ? (
                <div className="report-body result-enter" data-shipsite-task-complete>
                  <h3>{report.title}</h3>
                  {report.paragraphs.map((paragraph, i) => (
                    <p key={i}>{paragraph}</p>
                  ))}
                  {report.sourceNote ? <p className="report-source">{report.sourceNote}</p> : null}
                  <div className="capability-actions report-actions">
                    <button
                      type="button"
                      className="btn-primary primary"
                      onClick={handleDownloadPdf}
                      disabled={pdfState === "working"}
                      data-tool-download="pdf"
                      data-download-format="pdf"
                    >
                      {pdfState === "working" ? strings.pdfPreparing : strings.downloadReport}
                    </button>
                    {pdfState === "done" || pdfState === "error" ? (
                      <p className="hint report-pdf-status" role="status" style={{ margin: 0 }}>
                        {pdfState === "done" ? strings.pdfSaved : strings.pdfFailed}
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : null}
              {dianbaState === "idle" ? (
                dianbaMessage
                  ? <p className="result-note" data-tool-gate={dianbaBlocker ?? "member"}>{dianbaMessage}</p>
                  : <p className="result-hint">{strings.beforeRunDianba}</p>
              ) : null}
            </div>
          </section>
        </div>
      </section>
      )}
    </>
  );
}
