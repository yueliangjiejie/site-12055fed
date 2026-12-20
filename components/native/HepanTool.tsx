"use client";
// 雙人合盤工具（/hepan/）：兩人分開的空白表單、可修改重算；排出的兩張四柱盤
// 並排顯示，年支／日支六沖分列對照，附五行依據。可選情境（婚後住哪裡／
// 家用分擔／吵架後怎麼談）輸出討論卡＋今晚可問的一句話＋一個可執行小行動；
// 討論卡可一鍵複製，內容只有盤面對照與提問，不含任何個資。
// 分清命理參考與現實提問：不用分數、不判斷要不要結婚或分手。
import { useEffect, useState, type FormEvent } from "react";
import { computeHehun, type HehunErrorKey, type HehunResult } from "@/lib/hehun";
import type { BaziResult } from "@/lib/bazi";
import type { UiStrings } from "@/lib/ui-strings";
import { trackEvent } from "@/lib/track";

type ToolState = "idle" | "success" | "error";

const ERR_TEXT: Record<HehunErrorKey, keyof UiStrings> = {
  baziErrYear: "errYear",
  baziErrMonth: "errMonth",
  baziErrDay: "errDay",
  baziErrDate: "errDate",
  baziErrTime: "errTime",
  baziErrTimeFormat: "errTimeFormat",
};

function intOrNull(value: string): number {
  const text = value.trim();
  if (!text) return NaN;
  const n = Number(text);
  return Number.isFinite(n) ? Math.trunc(n) : NaN;
}

// 情境討論卡：只講盤面怎麼對照與「可以聊什麼」，不給命運結論。
const SCENARIOS: Record<string, { label: string; card: string[]; question: string; action: string }> = {
  home: {
    label: "婚後住哪裡",
    card: [
      "先看兩張盤的年支：若年支相沖，多半表示兩人原生家庭的習慣與節奏不同，住哪裡、離誰近，值得先談開；年支不相沖，這一題壓力較小，直接從日常安排聊起即可。",
      "再看日支：日支是每天的相處宮。日支相合，同住容易磨合；日支相沖，更要先把生活動線、噪音、探親頻率講明白。",
      "盤面只是對照，不是答案：住哪裡最終由預算、工作與家人狀況決定。",
    ],
    question: "如果我們明年要一起住，你最先想改掉我哪一個生活習慣？",
    action: "各自寫下三個「一定要有」和三個「不能接受」的居住條件，這週找 20 分鐘互相念給對方聽。",
  },
  money: {
    label: "家用分擔",
    card: [
      "年支對照看的是兩人對錢的「背景觀」：從小家裡怎麼處理錢，長大後常不自覺帶進婚姻。",
      "五行對照看的是節奏差：一方偏急、一方偏緩時，記帳與存錢的頻率要先約定，而不是事後互相責怪。",
      "盤面指出的是差異方向，實際分擔比例要靠收入、負債與家庭責任去算。",
    ],
    question: "如果這個月多出一筆獎金，你會想先存、先還、還是先花一部分？為什麼？",
    action: "打開各自的記帳 App（或銀行 App）給對方看本月的固定支出，一起列出三項可以一起調整的項目。",
  },
  fight: {
    label: "吵架後怎麼談",
    card: [
      "日支相合則吵架多半只是節奏差，說開就過；日支相沖則常是「一個想馬上談、一個需要先冷靜」的節奏差——無論哪一種，這都不是誰不愛誰。",
      "年支對照提醒：吵架時容易把原生家庭的說話方式帶出來，先察覺，再選擇要不要用。",
      "盤面說明的是兩人恢復節奏不同，和好方式要約定，而不是比誰先低頭。",
    ],
    question: "下次我們冷戰時，你希望我先做什麼？是先安靜陪你，還是先說一句「我們等一下再談」？",
    action: "現在就約定一個「暫停暗號」（一個詞或一個手勢），並寫下暫停後幾小時內一定回來把話說完。",
  },
};

export default function HepanTool({ strings }: { strings: UiStrings }) {
  const [a, setA] = useState({ y: "", m: "", d: "", t: "", p: "" });
  const [b, setB] = useState({ y: "", m: "", d: "", t: "", p: "" });
  const [scenario, setScenario] = useState<keyof typeof SCENARIOS>("home");
  const [state, setState] = useState<ToolState>("idle");
  const [result, setResult] = useState<HehunResult | null>(null);
  const [error, setError] = useState("");
  const [carried, setCarried] = useState(false);
  const [copied, setCopied] = useState(false);

  // 自願帶入：訪客在八字排盤頁核對過結果後，自己點「帶入合盤第一人」；
  // 資料只在本機 state 流轉，不進網址、不發請求。
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem("hepan-first-person");
      if (!raw) return;
      const saved = JSON.parse(raw) as { y?: string; m?: string; d?: string; t?: string; p?: string };
      // 讀完立即清掉：帶入只發生一次，重新整理回到空白表單（要再帶入就回 /bazi/ 再點）。
      window.sessionStorage.removeItem("hepan-first-person");
      if (saved && (saved.y || saved.m || saved.d)) {
        setA({ y: saved.y ?? "", m: saved.m ?? "", d: saved.d ?? "", t: saved.t ?? "", p: saved.p ?? "" });
        setCarried(true);
      }
    } catch {
      // 略過：舊資料格式不符時從空白開始。
    }
  }, []);

  // 改任一出生欄位後，舊的兩張命盤與討論卡不再對應輸入：立即隱藏，避免誤讀舊結果。
  function hideStaleResult() {
    setResult(null);
    setState("idle");
    setError("");
    setCopied(false);
  }
  const setAPerson = (next: { y: string; m: string; d: string; t: string; p: string }) => { setA(next); hideStaleResult(); };
  const setBPerson = (next: { y: string; m: string; d: string; t: string; p: string }) => { setB(next); hideStaleResult(); };
  // 清空帶入／清空資料：欄位、兩張命盤與討論卡一起回到初始狀態。
  function clearAll() {
    setA({ y: "", m: "", d: "", t: "", p: "" });
    setB({ y: "", m: "", d: "", t: "", p: "" });
    setCarried(false);
    hideStaleResult();
  }
  const hasInput = [a.y, a.m, a.d, a.t, a.p, b.y, b.m, b.d, b.t, b.p].some((v) => v.trim() !== "");

  const gaps: Array<{ id: string; label: string }> = [];
  if (!a.y.trim()) gaps.push({ id: "hehun-a-y", label: `${strings.groupA}·${strings.labelYear}` });
  if (!a.m.trim()) gaps.push({ id: "hehun-a-m", label: `${strings.groupA}·${strings.labelMonth}` });
  if (!a.d.trim()) gaps.push({ id: "hehun-a-d", label: `${strings.groupA}·${strings.labelDay}` });
  if (!b.y.trim()) gaps.push({ id: "hehun-b-y", label: `${strings.groupB}·${strings.labelYear}` });
  if (!b.m.trim()) gaps.push({ id: "hehun-b-m", label: `${strings.groupB}·${strings.labelMonth}` });
  if (!b.d.trim()) gaps.push({ id: "hehun-b-d", label: `${strings.groupB}·${strings.labelDay}` });

  function side(label: string, chart: BaziResult, cls: string) {
    return (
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
          {chart.pillars.hour ? (
            <div className="pillar">
              <span className="pillar-role">{strings.pillarHour}</span>
              <span className="pillar-tile gan">{chart.pillars.hour.gan}</span>
              <span className="pillar-tile zhi">{chart.pillars.hour.zhi}</span>
            </div>
          ) : (
            <div className="pillar" data-hour-unknown="true">
              <span className="pillar-role">{strings.pillarHour}</span>
              <span className="pillar-tile pillar-unknown-note">
                時辰未填：依命理慣例不列時柱，其餘三柱照常對照。
              </span>            </div>
          )}
        </div>
      </div>
    );
  }

  function runHehun(event: FormEvent) {
    trackEvent("task_start", { tool: "hehun-paipan" });
    event.preventDefault();
    if (gaps.length > 0) {
      setState("error");
      setResult(null);
      setError(`請填寫出生年份：兩人的出生年、月、日需填齊，缺：${gaps.map((g) => g.label).join("、")}。`);
      document.getElementById(gaps[0].id)?.focus();
      return;
    }
    const mk = (v: { y: string; m: string; d: string; t: string; p: string }) => ({
      year: intOrNull(v.y), month: intOrNull(v.m), day: intOrNull(v.d), time: v.t, hourUnknown: !v.t.trim(), place: v.p,
    });
    const outcome = computeHehun(mk(a), mk(b));
    if (!outcome.ok) {
      setState("error");
      setResult(null);
      setError(strings[ERR_TEXT[outcome.error]] ?? "這組生辰排不出盤，請檢查年月日是否真實存在。");
      return;
    }
    setResult(outcome.result);
    setError("");
    setState("success");
    trackEvent("task_complete", { tool: "hehun-paipan" });
  }

  const card = SCENARIOS[scenario];

  function copyCard() {
    const text = [
      `【雙人合盤討論卡 · ${card.label}】`,
      ...card.card,
      `今晚可問的一句話：${card.question}`,
      `一個可執行的小行動：${card.action}`,
      "—— 命盤轉角 BaZiTurn：曆法對照與現實提問，不是命運判決。",
    ].join("\n");
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    });
  }

  const personFields = (
    v: { y: string; m: string; d: string; t: string; p: string },
    set: (next: { y: string; m: string; d: string; t: string; p: string }) => void,
    prefix: string,
    group: string,
  ) => (
    <div>
      <span className="group-title">{group}</span>
      <div className="group-fields">
        <div className="field">
          <label htmlFor={`${prefix}-y`}>{strings.labelYear}</label>
          <input id={`${prefix}-y`} className="text-input" data-tool-input={`${prefix === "hehun-a" ? "a" : "b"}-y`} type="number" inputMode="numeric" min={1901} max={2050} placeholder={strings.phYear} value={v.y} onChange={(e) => set({ ...v, y: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-m`}>{strings.labelMonth}</label>
          <input id={`${prefix}-m`} className="text-input" data-tool-input={`${prefix === "hehun-a" ? "a" : "b"}-m`} type="number" inputMode="numeric" min={1} max={12} placeholder={strings.phMonth} value={v.m} onChange={(e) => set({ ...v, m: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-d`}>{strings.labelDay}</label>
          <input id={`${prefix}-d`} className="text-input" data-tool-input={`${prefix === "hehun-a" ? "a" : "b"}-d`} type="number" inputMode="numeric" min={1} max={31} placeholder={strings.phDay} value={v.d} onChange={(e) => set({ ...v, d: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}-t`}>{strings.labelTime}</label>
          <input id={`${prefix}-t`} className="text-input" data-tool-input={`${prefix === "hehun-a" ? "a" : "b"}-t`} type="text" inputMode="numeric" placeholder={strings.phTime} value={v.t} onChange={(e) => set({ ...v, t: e.target.value })} />
          <span className="hint">可留空：時辰不詳時不列時柱，其餘三柱照常對照。</span>
        </div>
      </div>
    </div>
  );

  return (
    <section className="container tool-section" id="hepan-tool" aria-label="雙人合盤">
      <div data-instrument="hehun-paipan">
        <section className="capability" data-capability="hehun-paipan" data-operation="tool-spec" data-state={state}>
          <p className="tool-lead">
            填兩個人的出生年、月、日（時間知道就填，不知道可留空），當場排出兩張盤。
            排盤在你自己的裝置上用曆法算出，不用連上網路；生辰不進網址、不上傳。
          </p>
          {carried ? (
            <div className="dianba-row" data-hepan-carried>
              <p className="hint">已帶入你在八字排盤頁核對過的生辰（只存在這台裝置），可直接改任一格再算。</p>
              <div className="capability-actions">
                <button type="button" className="btn-ghost" onClick={clearAll}>
                  清空帶入
                </button>
              </div>
            </div>
          ) : null}
          <form id="hehun-form" noValidate onSubmit={runHehun}>
            <fieldset className="group-pair">
              {personFields(a, setAPerson, "hehun-a", strings.groupA)}
              {personFields(b, setBPerson, "hehun-b", strings.groupB)}
            </fieldset>
            <div className="dianba-row">
              <div className="field">
                <label htmlFor="hepan-scenario">想先聊哪個情境？</label>
                <select id="hepan-scenario" className="select" value={scenario} onChange={(e) => setScenario(e.target.value as keyof typeof SCENARIOS)}>
                  {(Object.keys(SCENARIOS) as Array<keyof typeof SCENARIOS>).map((key) => (
                    <option value={key} key={key}>{SCENARIOS[key].label}</option>
                  ))}
                </select>
              </div>
              <div className="capability-actions">
                <button type="submit" className="btn-primary primary" data-tool-primary data-jtbd-action>
                  {state === "success" ? "改了生辰，重新合盤" : "排出兩張盤，看對照"}
                </button>
                {!carried && hasInput ? (
                  <button type="button" className="btn-ghost" onClick={clearAll}>清空資料</button>
                ) : null}
              </div>
            </div>
          </form>
          <div className="result-shell" data-tool-output aria-live="polite">
            {state === "error" && error ? <p className="result-error" data-tool-error>{error}</p> : null}
            {state === "idle" ? (
              <p className="result-hint">還沒排：填好兩人的年月日，點「排出兩張盤」就會看到對照與情境討論卡。</p>
            ) : null}
            {state === "success" && result ? (
              <div id="hepan-result" data-shipsite-task-complete>
                <div className="result-enter result-enter--hehun">
                  <div className="duel-grid">
                    {side(result.a.label, result.a.chart, "a")}
                    {side(result.b.label, result.b.chart, "b")}
                  </div>
                  <dl className="compare-list">
                    <div><dt>年柱差</dt><dd>{result.ageGapText}</dd></div>
                    <div><dt>年支／日支六沖對照</dt><dd>{result.clashText}</dd></div>
                    <div><dt>五行依據</dt><dd>{result.elementRelationText}</dd></div>
                    <div><dt>{result.a.label}五行</dt><dd>{result.fiveTexts[0]}</dd></div>
                    <div><dt>{result.b.label}五行</dt><dd>{result.fiveTexts[1]}</dd></div>
                  </dl>
                  <p className="hint">
                    以上是曆法對照（命理參考），不是評斷你們的關係：要不要在一起，由你們的相處與選擇決定。
                  </p>
                </div>
                <div className="verdict-block" data-hepan-card={scenario}>
                  <h3>情境討論卡 · {card.label}</h3>
                  {card.card.map((line) => (
                    <p key={line.slice(0, 12)}>{line}</p>
                  ))}
                  <p><strong>今晚可問的一句話：</strong>{card.question}</p>
                  <p><strong>一個可執行的小行動：</strong>{card.action}</p>
                  <div className="capability-actions">
                    <button type="button" className="btn-ghost" onClick={copyCard}>
                      {copied ? "已複製討論卡" : "複製這張討論卡"}
                    </button>
                  </div>
                  <p className="hint">複製的內容只有盤面對照與提問，不含你們的生辰等個人資料。</p>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </section>
  );
}
