// 合婚配对计算 —— 在两张八字盘之间做传统命理的日柱对照：
// 年差、日支六冲、日干五行相生相克、双方五行分布，配本地简读句库。
// 纯本地计算，不发出网络请求。深度合婚长报告是会员项目（云端生成），
// 这里只做可验证的传统对照。
import {
  BRANCH_ELEMENT,
  computeBazi,
  dayBranchClash,
  STEM_ELEMENT,
  type BaziRequest,
  type BaziResult,
  type Wuxing,
} from "./bazi";

export type HehunErrorKey =
  | "baziErrYear" | "baziErrMonth" | "baziErrDay" | "baziErrDate"
  | "baziErrTime" | "baziErrTimeFormat";

export interface HehunSide {
  label: string; // 甲 / 乙
  chart: BaziResult;
}

export interface HehunResult {
  a: HehunSide;
  b: HehunSide;
  ageGap: number;
  ageGapText: string; // 两人年差12岁
  clashText: string; // 日支六冲：午子相冲 / 日支无六冲
  clashFound: boolean;
  elementRelationText: string; // 土生金 / 土克水 / 两柱同为土
  elementRelationSentence: string;
  fiveTexts: [string, string]; // 双方五行分布
  verdict: string; // 本地简读（几句）
  memberLine: string; // 深度报告一行带过
}

export type HehunOutcome = { ok: true; result: HehunResult } | { ok: false; error: HehunErrorKey };

const GENERATES: Record<Wuxing, Wuxing> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const CONQUERS: Record<Wuxing, Wuxing> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

function elementRelation(aEl: Wuxing, bEl: Wuxing): { text: string; sentence: string } {
  if (aEl === bEl) {
    return { text: `两柱同为${aEl}`, sentence: `双方日干五行同为${aEl}，性情底色相近，容易有共鸣，也容易在同一处较劲。` };
  }
  if (GENERATES[aEl] === bEl) {
    return { text: `${aEl}生${bEl}`, sentence: `日柱五行${aEl}生${bEl}：传统命理视为相扶之象，相处中一方自然滋养另一方。` };
  }
  if (GENERATES[bEl] === aEl) {
    return { text: `${bEl}生${aEl}`, sentence: `日柱五行${bEl}生${aEl}：传统命理视为相扶之象，相处中一方自然滋养另一方。` };
  }
  if (CONQUERS[aEl] === bEl) {
    return { text: `${aEl}克${bEl}`, sentence: `日柱五行${aEl}克${bEl}：命理主磨合，分歧多在节奏而不在立场，多沟通可化。` };
  }
  return { text: `${bEl}克${aEl}`, sentence: `日柱五行${bEl}克${aEl}：命理主磨合，分歧多在节奏而不在立场，多沟通可化。` };
}

function chartFor(req: BaziRequest): { ok: true; chart: BaziResult } | { ok: false; error: HehunErrorKey } {
  const outcome = computeBazi({ ...req, hourUnknown: false, place: "" }, { requirePlace: false });
  if (!outcome.ok) {
    // 合婚没有时辰未知与出生地输入，把对应错误键归到时间/日期键上。
    if (outcome.error === "baziErrRange") return { ok: false, error: "baziErrYear" };
    if (outcome.error === "baziErrPlace") return { ok: false, error: "baziErrTime" };
    return { ok: false, error: outcome.error };
  }
  return { ok: true, chart: outcome.result };
}

/** 合婚对照：先验甲（你）的信息，再验乙（对方），都通过后做传统对照。 */
export function computeHehun(a: BaziRequest, b: BaziRequest): HehunOutcome {
  const aChart = chartFor(a);
  if (!aChart.ok) return aChart;
  const bChart = chartFor(b);
  if (!bChart.ok) return bChart;

  const ageGap = Math.abs((a.year ?? 0) - (b.year ?? 0));
  const clash = dayBranchClash(aChart.chart.pillars.day.zhi, bChart.chart.pillars.day.zhi);
  const aEl = STEM_ELEMENT[aChart.chart.pillars.day.gan];
  const bEl = STEM_ELEMENT[bChart.chart.pillars.day.gan];
  const relation = elementRelation(aEl, bEl);

  const clashText = clash ? `日支六冲：${clash}` : "日支无六冲";
  const clashSentence = clash
    ? `日支${clash.slice(0, 2)}相冲：传统命理称六冲，主两人作息与聚散节奏不同，宜留出各自空间。`
    : "日支无六冲：相处节奏平和，少了命理上「对冲」的那一层磨合。";

  const ageSentence = ageGap >= 10
    ? `两人年差${ageGap}岁，年柱隔了一轮地支，命理上称「年支相冲」的组合，也意味着成长背景差异更大。`
    : ageGap === 0
      ? "两人同岁，年柱相同，成长年代一致，话题与回忆容易对上。"
      : `两人年差${ageGap}岁，年柱相近，成长背景重叠较多。`;

  const aDay = aChart.chart.pillars.day.label;
  const bDay = bChart.chart.pillars.day.label;
  const verdict = [
    `甲日柱${aDay}，乙日柱${bDay}。`,
    clashSentence,
    relation.sentence,
    ageSentence,
    "以上为传统命理的民俗对照，供参考，不构成感情决策依据。",
  ].join("");

  return {
    ok: true,
    result: {
      a: { label: "甲（你）", chart: aChart.chart },
      b: { label: "乙（对方）", chart: bChart.chart },
      ageGap,
      ageGapText: `两人年差${ageGap}岁`,
      clashText,
      clashFound: clash != null,
      elementRelationText: relation.text,
      elementRelationSentence: relation.sentence,
      fiveTexts: [aChart.chart.fiveElementsText, bChart.chart.fiveElementsText],
      verdict,
      memberLine: "深度合婚长报告由云端大模型按两张命盘撰写，属会员项目，可在「点题报告」中选「合婚」生成。",
    },
  };
}
