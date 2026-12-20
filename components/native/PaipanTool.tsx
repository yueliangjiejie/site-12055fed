"use client";
// 排盤工具區：單人八字排盤（本站唯一的排盤工具；紫微／合婚／點題面板與程式碼已移除）。
// 工具是一個 capability：data-capability + data-operation="tool-spec"，
// 狀態機 data-state: idle → working → success | error；結果在 data-tool-output，
// 錯誤在 [data-tool-error]；動作按鈕在 .capability-actions 裡。
import { useEffect, useState, type FormEvent } from "react";
import { computeBazi, CITY_LONGITUDE, type BaziErrorKey, type BaziResult } from "@/lib/bazi";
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

export default function PaipanTool({ strings }: { strings: UiStrings }) {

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
      setBaziError(strings[ERR_TEXT[outcome.error]] ?? "排盤失敗，請確認輸入後再試一次。");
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
        setBaziError(strings[ERR_TEXT[outcome.error]] ?? "排盤失敗，請確認輸入後再試一次。");
      }
    }
    window.addEventListener("paipan:load-example", loadExample);
    return () => window.removeEventListener("paipan:load-example", loadExample);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);







  return (
    <>
      <section className="container tool-section" id="paipan" aria-label={strings.toolCardTitle}>
        <div className="tool-card">
          {/* —— 八字排盤 —— */}
          <div data-instrument="bazi-paipan" id="panel-bazi" className="capability-panel" role="group" aria-label={strings.modeBazi}>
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
                    {baziShowErrors && !String(b.t).trim() && b.u !== "yes" ? <p className="field-error" id="bazi-b-t-err">請填寫出生時間，如 13:30；確實不知道就展開「更多選項」，選「是，時辰不確定」</p> : null}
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

        </div>
        <p className="privacy-strip">
          排盤在你的裝置上完成。選擇帶入合盤時，生辰會暫存在這個分頁，讀取後即清除。
        </p>
      </section>
      </>
  );
}
