// 雙人合盤對照計算 —— 兩張八字盤之間的傳統命理依據：
// 年支六沖（按雙方年支實算，不用「年齡差」推測）、日支六沖（與年支分列）、
// 日干五行相生相克、雙方五行分佈，配本地簡讀句庫。
// 純本地計算，不發出網路請求；不產生任何配對分數，也不判斷結婚或分手。
// 回歸基準：立春後相隔 12 年同生肖（年支相同）不算沖；相隔 6 年（年支對沖）算沖。
import {
  computeBazi,
  STEM_ELEMENT,
  type BaziRequest,
  type BaziResult,
  type Wuxing,
} from "./bazi";

// Re-exported so consumers of this module (components/native/HepanTool.tsx)
// can import the chart type beside computeHehun without reaching into ./bazi.
export type { BaziResult };

export type HehunErrorKey =
  | "baziErrYear" | "baziErrMonth" | "baziErrDay" | "baziErrDate"
  | "baziErrTime" | "baziErrTimeFormat";

export interface HehunSide {
  label: string; // 第一人 / 第二人
  chart: BaziResult;
}

export interface HehunResult {
  a: HehunSide;
  b: HehunSide;
  ageGap: number;
  ageGapText: string; // 两人年差12岁
  yearClashText: string; // 年支六沖：午子相沖 / 年支無六沖
  yearClashFound: boolean;
  dayClashText: string; // 日支六沖：午子相沖 / 日支無六沖
  dayClashFound: boolean;
  clashText: string; // 年支與日支合併一行（相容舊顯示）
  clashFound: boolean;
  elementRelationText: string; // 土生金 / 土克水 / 两柱同为土
  elementRelationSentence: string;
  fiveTexts: [string, string]; // 双方五行分布
  verdict: string; // 本地简读（几句）
  memberLine: string; // 免費範圍說明（不含會員推銷）
}

export type HehunOutcome = { ok: true; result: HehunResult } | { ok: false; error: HehunErrorKey };

const GENERATES: Record<Wuxing, Wuxing> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const CONQUERS: Record<Wuxing, Wuxing> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

/** 地支六沖對照表：子午、丑未、寅申、卯酉、辰戌、巳亥。 */
const CLASH_PAIR: Record<string, string> = {
  子: "午", 午: "子",
  丑: "未", 未: "丑",
  寅: "申", 申: "寅",
  卯: "酉", 酉: "卯",
  辰: "戌", 戌: "辰",
  巳: "亥", 亥: "巳",
};

/** 兩個地支是否構成六沖；是則回「午子相沖」樣式的文字。 */
export function branchClashText(a: string, b: string): string | null {
  if (a === b) return null;
  if (CLASH_PAIR[a] === b) return `${a}${b}相沖`;
  return null;
}

function elementRelation(aEl: Wuxing, bEl: Wuxing): { text: string; sentence: string } {
  if (aEl === bEl) {
    return { text: `兩柱同為${aEl}`, sentence: `雙方日干五行同為${aEl}，性情底色相近，容易有共鳴，也容易在同一處較勁。` };
  }
  if (GENERATES[aEl] === bEl) {
    return { text: `${aEl}生${bEl}`, sentence: `日柱五行${aEl}生${bEl}：傳統命理視為相扶之象，相處中一方自然滋養另一方。` };
  }
  if (GENERATES[bEl] === aEl) {
    return { text: `${bEl}生${aEl}`, sentence: `日柱五行${bEl}生${aEl}：傳統命理視為相扶之象，相處中一方自然滋養另一方。` };
  }
  if (CONQUERS[aEl] === bEl) {
    return { text: `${aEl}克${bEl}`, sentence: `日柱五行${aEl}克${bEl}：命理主磨合，分歧多在節奏而不在立場，多溝通可化。` };
  }
  return { text: `${bEl}克${aEl}`, sentence: `日柱五行${bEl}克${aEl}：命理主磨合，分歧多在節奏而不在立場，多溝通可化。` };
}

function chartFor(req: BaziRequest): { ok: true; chart: BaziResult } | { ok: false; error: HehunErrorKey } {
  // 時辰不詳照樣可用（時柱留空，不假填中午）；出生地照常傳入做真太陽時校正。
  const outcome = computeBazi({ ...req }, { requirePlace: false });
  if (!outcome.ok) {
    if (outcome.error === "baziErrRange") return { ok: false, error: "baziErrYear" };
    if (outcome.error === "baziErrPlace") return { ok: false, error: "baziErrTime" };
    return { ok: false, error: outcome.error };
  }
  return { ok: true, chart: outcome.result };
}

/** 雙人合盤：分別驗第一人、第二人的生辰，都通過後做傳統命理對照。 */
export function computeHehun(a: BaziRequest, b: BaziRequest): HehunOutcome {
  const aChart = chartFor(a);
  if (!aChart.ok) return aChart;
  const bChart = chartFor(b);
  if (!bChart.ok) return bChart;

  const ageGap = Math.abs((a.year ?? 0) - (b.year ?? 0));
  const aYearZhi = aChart.chart.pillars.year.zhi;
  const bYearZhi = bChart.chart.pillars.year.zhi;
  const aDayZhi = aChart.chart.pillars.day.zhi;
  const bDayZhi = bChart.chart.pillars.day.zhi;

  // 年支六沖按雙方年支實算（子午、丑未、寅申、卯酉、辰戌、巳亥），
  // 不以年齡差推測：隔 12 年同生肖（年支相同）不算沖，隔 6 年（年支對沖）算沖。
  const yearClash = branchClashText(aYearZhi, bYearZhi);
  const dayClash = branchClashText(aDayZhi, bDayZhi);
  const aEl = STEM_ELEMENT[aChart.chart.pillars.day.gan];
  const bEl = STEM_ELEMENT[bChart.chart.pillars.day.gan];
  const relation = elementRelation(aEl, bEl);

  const yearClashText = yearClash ? `年支六沖：${yearClash}` : "年支無六沖";
  const dayClashText = dayClash ? `日支六沖：${dayClash}` : "日支無六沖";
  const clashText = yearClash && dayClash
    ? `${yearClashText}；${dayClashText}`
    : yearClash
      ? `${yearClashText}；${dayClashText}`
      : `${yearClashText}；${dayClashText}`;

  const yearClashSentence = yearClash
    ? `年支${yearClash.slice(0, 2)}相沖：傳統命理稱六沖，兩人成長背景與家族節奏差異較大，生活習慣上需要多一點互相說明。`
    : "年支無六沖：兩人成長背景沒有命理上的「對沖」那一層，家庭習慣的差異主要靠實際相處去了解。";

  const dayClashSentence = dayClash
    ? `日支${dayClash.slice(0, 2)}相沖：傳統命理視日支為相處宮，兩人日常作息與聚散節奏不同，宜留出各自空間。`
    : "日支無六沖：相處節奏平和，少了命理上「對沖」的那一層磨合。";

  const ageSentence = ageGap === 0
    ? "兩人同年出生，年柱相同，成長年代一致，話題與回憶容易對上。"
    : ageGap % 12 === 0
      ? `兩人相差${ageGap}歲、同生肖（年支相同）：命理上不算沖，成長年代不同但年柱呼應。`
      : ageGap % 12 === 6
        ? `兩人相差${ageGap}歲、生肖相對（年支六沖）：命理上主家庭背景差異較大，屬實際相處要留意的範圍。`
        : `兩人相差${ageGap}歲，年支${aYearZhi === bYearZhi ? "相同" : "非對沖"}，成長背景差異屬一般範圍。`;

  const aDay = aChart.chart.pillars.day.label;
  const bDay = bChart.chart.pillars.day.label;
  const verdict = [
    `第一人日柱${aDay}，第二人日柱${bDay}。`,
    yearClashSentence,
    dayClashSentence,
    relation.sentence,
    ageSentence,
    "以上為傳統命理的依據說明，只是討論的起點，不構成感情決策依據；本站不用配對分數，也不判斷該結婚或分手。",
  ].join("");

  return {
    ok: true,
    result: {
      a: { label: "第一人", chart: aChart.chart },
      b: { label: "第二人", chart: bChart.chart },
      ageGap,
      ageGapText: `兩人相差${ageGap}歲`,
      yearClashText,
      yearClashFound: yearClash != null,
      dayClashText,
      dayClashFound: dayClash != null,
      clashText,
      clashFound: yearClash != null || dayClash != null,
      elementRelationText: relation.text,
      elementRelationSentence: relation.sentence,
      fiveTexts: [aChart.chart.fiveElementsText, bChart.chart.fiveElementsText],
      verdict,
      memberLine: "免費範圍：兩張盤、日支與五行依據、情境討論卡都可在此頁直接使用，免費免登入。",
    },
  };
}
