// 点题报告（本地解读版）——合婚、复合、子女缘、流年四个免费题目的逐段报告，
// 全部在访客浏览器本地生成：只引用真实排盘数据（四柱、五行、十神、日柱关系），
// 确定性规则句库，不发网络请求、不用大模型。财运题的云端深度报告是会员项，
// 仍走 /api/report/generate（未登录由服务端答 401，见 plan/backend-contract.md）。
import {
  BRANCHES,
  BRANCH_ELEMENT,
  GOD_NOTES,
  STEMS,
  STEM_ELEMENT,
  WUXING_ORDER,
  tenGod,
  type BaziResult,
  type Wuxing,
} from "./bazi";

// 五行相生环：木→火→土→金→水→木；相克：木克土、土克水、水克火、火克金、金克木。
const GENERATES: Record<Wuxing, Wuxing> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const CONQUERS: Record<Wuxing, Wuxing> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };
// 地支六冲（与 lib/bazi.ts 同表）。
const CLASH_PAIRS = new Set(["子午", "丑未", "寅申", "卯酉", "辰戌", "巳亥"]);

const FREE_TOPICS = ["合婚", "复合", "子女缘", "流年"] as const;

/** 该题目是否属于本地免费报告（财运是会员云端题目，不在其列）。 */
export function isFreeTopic(topic: string): boolean {
  return (FREE_TOPICS as readonly string[]).includes(topic);
}

/** 合婚页已排过的对方盘要点（供合婚、复合两题引用，没有则为 null）。 */
export interface PartnerContext {
  ageGapText: string;
  clashText: string;
  relationText: string;
}

export interface LocalReport {
  topic: string;
  title: string;
  paragraphs: string[];
  sourceNote: string;
}

function rel(aEl: Wuxing, bEl: Wuxing): string {
  if (aEl === bEl) return `同属${aEl}`;
  if (GENERATES[aEl] === bEl) return `${aEl}生${bEl}`;
  if (GENERATES[bEl] === aEl) return `${bEl}生${aEl}`;
  if (CONQUERS[aEl] === bEl) return `${aEl}克${bEl}`;
  return `${bEl}克${aEl}`;
}

/** 夫妻宫（日支）与日主的生克，翻成一句相处姿态。 */
function stance(el: Wuxing, palaceEl: Wuxing): string {
  if (el === palaceEl) return "同气相求，容易有默契，也容易在同一处固执。";
  if (GENERATES[el] === palaceEl) return "你付出得多，是关系里先伸手照拂的一方，留意别把付出当成理所当然。";
  if (GENERATES[palaceEl] === el) return "这宫位滋养你，关系里你多得照应，记得把感受说出口。";
  if (CONQUERS[el] === palaceEl) return "你主导节奏，关心容易说成安排，松一寸反而更稳。";
  return "这宫位克日主，关系里的规矩感和压力偏重，边界是要练的功课。";
}

/** 公历年的流年干支（术数通行式： (年-4) 对 10/12 取余）。 */
export function flowYearGanzhi(year: number): { gan: string; zhi: string } {
  const gan = STEMS[(((year - 4) % 10) + 10) % 10];
  const zhi = BRANCHES[(((year - 4) % 12) + 12) % 12];
  return { gan, zhi };
}

function branchRelation(a: string, b: string): { name: string; sentence: string } {
  if (a === b) {
    return { name: "伏吟", sentence: "流年支与日支相同，命理称伏吟：婚姻宫被引动，感情议题容易浮上桌面，正好把话说开。" };
  }
  if (CLASH_PAIRS.has(a + b) || CLASH_PAIRS.has(b + a)) {
    return { name: `六冲（${a}${b}）`, sentence: "流年支与日支六冲：聚散、搬迁、节奏变动多，感情大事放在沟通清楚之后再定。" };
  }
  const aEl = BRANCH_ELEMENT[a];
  const bEl = BRANCH_ELEMENT[b];
  if (GENERATES[bEl] === aEl || GENERATES[aEl] === bEl) {
    return { name: "相生", sentence: "流年支与日支相生：感情线平稳有暖意，适合按自己的节奏推进。" };
  }
  return { name: "无冲无合", sentence: "流年支与日支无冲无合：感情线平顺，不会有大风浪，也不会凭空起波澜。" };
}

/**
 * 本地点题报告（本地解读版）：逐段引用真实盘面结构，规则确定、可复算。
 * 同一张盘 + 同一题 + 同一年 → 同一份报告。
 */
export function buildLocalReport(topic: string, chart: BaziResult, partner: PartnerContext | null): LocalReport {
  const dayGan = chart.dayMaster;
  const dayEl = STEM_ELEMENT[dayGan];
  const dayZhi = chart.pillars.day.zhi;
  const dayZhiEl = BRANCH_ELEMENT[dayZhi];
  const counts = chart.fiveElements;
  const dominant = WUXING_ORDER.filter((el) => counts[el] >= 3);
  const missing = WUXING_ORDER.filter((el) => counts[el] === 0);
  const hour = chart.pillars.hour;

  const now = new Date();
  const flowYear = now.getFullYear();
  const flow = flowYearGanzhi(flowYear);
  const flowGod = tenGod(dayGan, flow.gan);
  const flowDayRel = branchRelation(dayZhi, flow.zhi);

  const four = [
    chart.pillars.year.display,
    chart.pillars.month.display,
    chart.pillars.day.display,
    hour?.display ?? "（时柱空）",
  ].join(" ");

  const paragraphs: string[] = [];
  paragraphs.push(
    `${chart.lunarText}（${chart.shiChenText}）排得四柱 ${four}。日主${dayGan}（${dayEl}），五行分布 ${chart.fiveElementsText}。以下每一段都从这张盘的结构出发，对得回盘面。`
  );

  if (topic === "合婚") {
    paragraphs.push(
      `夫妻宫看日支：你日坐${dayZhi}（${dayZhiEl}），与日主${dayGan}（${dayEl}）${rel(dayEl, dayZhiEl)}。命理以日支为婚姻宫，${stance(dayEl, dayZhiEl)}`
    );
    paragraphs.push(
      `五行互补是传统合婚的第二条对照：你命局${dominant.length ? `${dominant.join("、")}偏旺` : "五行分布尚均衡"}${missing.length ? `、${missing.join("、")}偏弱` : ""}。老话讲伴侣盘中补到弱项五行的，相处往往省力——这是可以在对方盘上直接核对的规则。`
    );
    paragraphs.push(
      partner
        ? `已排的对方盘给出第三条对照：${partner.ageGapText}，${partner.clashText}，日柱五行${partner.relationText}。这三条与本地合婚盘一致，可回「八字合婚」页复核。`
        : `你还没有排对方盘。在「八字合婚」页填入双方生辰，本地就能给出年差、日支六冲、日干五行生克三条核心对照，不需要任何账号。`
    );
    paragraphs.push(`时机看流年：今年流年${flow.gan}${flow.zhi}，流年支与你的日支${dayZhi}${flowDayRel.name}。${flowDayRel.sentence}`);
  } else if (topic === "复合") {
    paragraphs.push(
      `复合先看婚姻宫：日支${dayZhi}（${dayZhiEl}）与日主${dayGan}（${dayEl}）${rel(dayEl, dayZhiEl)}，${stance(dayEl, dayZhiEl)}旧缘回到这张盘上，先要过的就是这一姿态关。`
    );
    paragraphs.push(
      chart.pillars.month.shiShen
        ? `月柱${chart.pillars.month.display}的月干${chart.pillars.month.gan}为「${chart.pillars.month.shiShen}」，${GOD_NOTES[chart.pillars.month.shiShen]}月令如这一年的天气：复合里的张力来源，多半在这里写着。`
        : `月令之气贯穿全局：旧缘的张力来源，多写在月柱与日柱的生克里，这是本段能给你的确定观察。`
    );
    paragraphs.push(
      partner
        ? `对方盘已排：${partner.ageGapText}，${partner.clashText}，日柱五行${partner.relationText}。日支若六冲，复合后仍要处理聚散节奏——这是本地规则能直接告诉你的事。`
        : `对方生辰未排：放进「八字合婚」即可看两人日支是否六冲、日干五行如何生克，全部本地计算、不发网络请求。`
    );
    paragraphs.push(`时机看流年：今年流年${flow.gan}${flow.zhi}，流年支与你的日支${dayZhi}${flowDayRel.name}。${flowDayRel.sentence}`);
  } else if (topic === "子女缘") {
    if (hour) {
      const hourEl = BRANCH_ELEMENT[hour.zhi];
      paragraphs.push(
        `子女宫看时柱：你时柱${hour.display}，时干${hour.gan}为「${hour.shiShen ?? "比肩"}」${hour.shiShen ? `，${GOD_NOTES[hour.shiShen]}` : ""}时支${hour.zhi}属${hourEl}，与日主${dayGan}（${dayEl}）${rel(dayEl, hourEl)}。命理以时柱看子女缘与晚年光景。`
      );
      paragraphs.push(
        `时柱与日主的生克落在相处方式上：${rel(dayEl, hourEl) === `${dayEl}生${hourEl}` || rel(dayEl, hourEl) === `${hourEl}生${dayEl}` ? "相生为缘分滋养型，陪伴本身就是最好的教育。" : rel(dayEl, hourEl).includes("克") ? "带克为规矩管教型，管住分寸、留住耐心，是这段缘分的功课。" : "同气为同行型，像朋友一样一起长大，界限感要早立。"}`
      );
    } else {
      paragraphs.push(
        "时辰未知，时柱留空：子女宫这一段暂时缺读——这正是排盘页把「时柱相关论断暂缺」写进提示的原因。补上时辰重排，本报告会自动补齐这一段，规则照旧、结论照旧可复算。"
      );
    }
    paragraphs.push(
      `年柱${chart.pillars.year.display}记家族根基，月柱${chart.pillars.month.display}记父母宫：子女议题的底色常在这两柱与日柱的关系里，本报告不越过盘面替你下断语。`
    );
  } else {
    // 流年
    paragraphs.push(
      `今年（${flowYear} 年）流年${flow.gan}${flow.zhi}：流年天干${flow.gan}（${STEM_ELEMENT[flow.gan]}）对日主${dayGan}为「${flowGod}」。${GOD_NOTES[flowGod]}流年以立春换年，立春之前仍按上一年干支看。`
    );
    paragraphs.push(
      `流年支${flow.zhi}（${BRANCH_ELEMENT[flow.zhi]}）落到你的日支${dayZhi}上：${flowDayRel.name}。${flowDayRel.sentence}`
    );
    paragraphs.push(
      `再把流年放回全局：你命局${dominant.length ? `${dominant.join("、")}偏旺` : "五行分布均衡"}${missing.length ? `、${missing.join("、")}偏弱` : ""}，流年之气偏向${STEM_ELEMENT[flow.gan]}${STEM_ELEMENT[flow.gan] === dayEl ? "，与日主同行，自我的事推得动" : GENERATES[STEM_ELEMENT[flow.gan]] === dayEl ? "，流年生你，是接住机会的一年" : GENERATES[dayEl] === STEM_ELEMENT[flow.gan] ? "，你生流年，是往外付出、播种的一年" : "，与日主相异，宜顺势不宜硬顶"}。`
    );
  }

  if (chart.notes.length) {
    paragraphs.push(`排盘提示（影响本报告取用）：${chart.notes.join(" ")}`);
  }

  return {
    topic,
    title: `${topic}点题报告（本地解读版）`,
    paragraphs,
    sourceNote:
      "本报告由本站确定性规则引擎在你的浏览器本地生成：引用上面这张真实排盘数据，不含大模型、不发网络请求、不计次数。合婚、复合、子女缘、流年四题免费；财运题的云端深度报告属会员项，会员方案开通前暂不可用。命理解读供参考娱乐，不构成医疗、财务或法律建议。",
  };
}
