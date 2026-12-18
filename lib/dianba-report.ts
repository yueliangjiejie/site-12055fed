// 點題報告（本地解讀版）——合婚、複合、子女緣、流年四個免費題目的逐段報告，
// 全部在訪客瀏覽器本地生成：只引用真實排盤資料（四柱、五行、十神、日柱關係），
// 確定性規則句庫，不髮網絡請求、不用大模型。財運題的雲端深度報告是會員項，
// 仍走 /api/report/generate（未登入由服務端答 401，見 plan/backend-contract.md）。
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

// 五行相生環：木→火→土→金→水→木；相剋：木克土、土克水、水克火、火克金、金克木。
const GENERATES: Record<Wuxing, Wuxing> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const CONQUERS: Record<Wuxing, Wuxing> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };
// 地支六沖（與 lib/bazi.ts 同表）。
const CLASH_PAIRS = new Set(["子午", "醜未", "寅申", "卯酉", "辰戌", "巳亥"]);

const FREE_TOPICS = ["合婚", "複合", "子女緣", "流年"] as const;

/** 該題目是否屬於本地免費報告（財運是會員雲端題目，不在其列）。 */
export function isFreeTopic(topic: string): boolean {
  return (FREE_TOPICS as readonly string[]).includes(topic);
}

/** 合婚頁已排過的對方盤要點（供合婚、複合兩題引用，沒有則為 null）。 */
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
  if (aEl === bEl) return `同屬${aEl}`;
  if (GENERATES[aEl] === bEl) return `${aEl}生${bEl}`;
  if (GENERATES[bEl] === aEl) return `${bEl}生${aEl}`;
  if (CONQUERS[aEl] === bEl) return `${aEl}克${bEl}`;
  return `${bEl}克${aEl}`;
}

/** 夫妻宮（日支）與日主的生克，翻成一句相處姿態。 */
function stance(el: Wuxing, palaceEl: Wuxing): string {
  if (el === palaceEl) return "同氣相求，容易有默契，也容易在同一處固執。";
  if (GENERATES[el] === palaceEl) return "你付出得多，是關係裡先伸手照拂的一方，留意別把付出當成理所當然。";
  if (GENERATES[palaceEl] === el) return "這宮位滋養你，關係裡你多得照應，記得把感受說出口。";
  if (CONQUERS[el] === palaceEl) return "你主導節奏，關心容易說成安排，松一寸反而更穩。";
  return "這宮位剋日主，關係裡的規矩感和壓力偏重，邊界是要練的功課。";
}

/** 公曆年的流年干支（術數通行式： (年-4) 對 10/12 取餘）。 */
export function flowYearGanzhi(year: number): { gan: string; zhi: string } {
  const gan = STEMS[(((year - 4) % 10) + 10) % 10];
  const zhi = BRANCHES[(((year - 4) % 12) + 12) % 12];
  return { gan, zhi };
}

function branchRelation(a: string, b: string): { name: string; sentence: string } {
  if (a === b) {
    return { name: "伏吟", sentence: "流年支與日支相同，命理稱伏吟：婚姻宮被引動，感情議題容易浮上桌面，正好把話說開。" };
  }
  if (CLASH_PAIRS.has(a + b) || CLASH_PAIRS.has(b + a)) {
    return { name: `六沖（${a}${b}）`, sentence: "流年支與日支六沖：聚散、搬遷、節奏變動多，感情大事放在溝通清楚之後再定。" };
  }
  const aEl = BRANCH_ELEMENT[a];
  const bEl = BRANCH_ELEMENT[b];
  if (GENERATES[bEl] === aEl || GENERATES[aEl] === bEl) {
    return { name: "相生", sentence: "流年支與日支相生：感情線平穩有暖意，適合按自己的節奏推進。" };
  }
  return { name: "無衝無合", sentence: "流年支與日支無衝無合：感情線平順，不會有大風浪，也不會憑空起波瀾。" };
}

/**
 * 本地點題報告（本地解讀版）：逐段引用真實盤面結構，規則確定、可復算。
 * 同一張盤 + 同一題 + 同一年 → 同一份報告。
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
    hour?.display ?? "（時柱空）",
  ].join(" ");

  const paragraphs: string[] = [];
  paragraphs.push(
    `${chart.lunarText}（${chart.shiChenText}）排得四柱 ${four}。日主${dayGan}（${dayEl}），五行分佈 ${chart.fiveElementsText}。以下每一段都從這張盤的結構出發，對得回盤面。`
  );

  if (topic === "合婚") {
    paragraphs.push(
      `夫妻宮看日支：你日坐${dayZhi}（${dayZhiEl}），與日主${dayGan}（${dayEl}）${rel(dayEl, dayZhiEl)}。命理以日支為婚姻宮，${stance(dayEl, dayZhiEl)}`
    );
    paragraphs.push(
      `五行互補是傳統合婚的第二條對照：你命局${dominant.length ? `${dominant.join("、")}偏旺` : "五行分佈尚均衡"}${missing.length ? `、${missing.join("、")}偏弱` : ""}。老話講伴侶盤中補到弱項五行的，相處往往省力——這是可以在對方盤上直接核對的規則。`
    );
    paragraphs.push(
      partner
        ? `已排的對方盤給出第三條對照：${partner.ageGapText}，${partner.clashText}，日柱五行${partner.relationText}。這三條與本地合婚盤一致，可回「八字合婚」頁複核。`
        : `你還沒有排對方盤。在「八字合婚」頁填入雙方生辰，本地就能給出年差、日支六沖、日干五行生剋三條核心對照，不需要任何賬號。`
    );
    paragraphs.push(`時機看流年：今年流年${flow.gan}${flow.zhi}，流年支與你的日支${dayZhi}${flowDayRel.name}。${flowDayRel.sentence}`);
  } else if (topic === "複合") {
    paragraphs.push(
      `複合先看婚姻宮：日支${dayZhi}（${dayZhiEl}）與日主${dayGan}（${dayEl}）${rel(dayEl, dayZhiEl)}，${stance(dayEl, dayZhiEl)}舊緣回到這張盤上，先要過的就是這一姿態關。`
    );
    paragraphs.push(
      chart.pillars.month.shiShen
        ? `月柱${chart.pillars.month.display}的月幹${chart.pillars.month.gan}為「${chart.pillars.month.shiShen}」，${GOD_NOTES[chart.pillars.month.shiShen]}月令如這一年的天氣：複合裡的張力來源，多半在這裡寫著。`
        : `月令之氣貫穿全域性：舊緣的張力來源，多寫在月柱與日柱的生克里，這是本段能給你的確定觀察。`
    );
    paragraphs.push(
      partner
        ? `對方盤已排：${partner.ageGapText}，${partner.clashText}，日柱五行${partner.relationText}。日支若六沖，複合後仍要處理聚散節奏——這是本地規則能直接告訴你的事。`
        : `對方生辰未排：放進「八字合婚」即可看兩人日支是否六沖、日干五行如何生克，全部本地計算、不髮網絡請求。`
    );
    paragraphs.push(`時機看流年：今年流年${flow.gan}${flow.zhi}，流年支與你的日支${dayZhi}${flowDayRel.name}。${flowDayRel.sentence}`);
  } else if (topic === "子女緣") {
    if (hour) {
      const hourEl = BRANCH_ELEMENT[hour.zhi];
      paragraphs.push(
        `子女宮看時柱：你時柱${hour.display}，時幹${hour.gan}為「${hour.shiShen ?? "比肩"}」${hour.shiShen ? `，${GOD_NOTES[hour.shiShen]}` : ""}時支${hour.zhi}屬${hourEl}，與日主${dayGan}（${dayEl}）${rel(dayEl, hourEl)}。命理以時柱看子女緣與晚年光景。`
      );
      paragraphs.push(
        `時柱與日主的生剋落在相處方式上：${rel(dayEl, hourEl) === `${dayEl}生${hourEl}` || rel(dayEl, hourEl) === `${hourEl}生${dayEl}` ? "相生為緣分滋養型，陪伴本身就是最好的教育。" : rel(dayEl, hourEl).includes("克") ? "帶克為規矩管教型，管住分寸、留住耐心，是這段緣分的功課。" : "同氣為同行型，像朋友一樣一起長大，界限感要早立。"}`
      );
    } else {
      paragraphs.push(
        "時辰未知，時柱留空：子女宮這一段暫時缺讀——這正是排盤頁把「時柱相關論斷暫缺」寫進提示的原因。補上時辰重排，本報告會自動補齊這一段，規則照舊、結論照舊可復算。"
      );
    }
    paragraphs.push(
      `年柱${chart.pillars.year.display}記家族根基，月柱${chart.pillars.month.display}記父母宮：子女議題的底色常在這兩柱與日柱的關係裡，本報告不越過盤面替你下斷語。`
    );
  } else {
    // 流年
    paragraphs.push(
      `今年（${flowYear} 年）流年${flow.gan}${flow.zhi}：流年天干${flow.gan}（${STEM_ELEMENT[flow.gan]}）對日主${dayGan}為「${flowGod}」。${GOD_NOTES[flowGod]}流年以立春換年，立春之前仍按上一年干支看。`
    );
    paragraphs.push(
      `流年支${flow.zhi}（${BRANCH_ELEMENT[flow.zhi]}）落到你的日支${dayZhi}上：${flowDayRel.name}。${flowDayRel.sentence}`
    );
    paragraphs.push(
      `再把流年放回全域性：你命局${dominant.length ? `${dominant.join("、")}偏旺` : "五行分佈均衡"}${missing.length ? `、${missing.join("、")}偏弱` : ""}，流年之氣偏向${STEM_ELEMENT[flow.gan]}${STEM_ELEMENT[flow.gan] === dayEl ? "，與日主同行，自我的事推得動" : GENERATES[STEM_ELEMENT[flow.gan]] === dayEl ? "，流年生你，是接住機會的一年" : GENERATES[dayEl] === STEM_ELEMENT[flow.gan] ? "，你生流年，是往外付出、播種的一年" : "，與日主相異，宜順勢不宜硬頂"}。`
    );
  }

  if (chart.notes.length) {
    paragraphs.push(`排盤提示（影響本報告取用）：${chart.notes.join(" ")}`);
  }

  return {
    topic,
    title: `${topic}點題報告（本地解讀版）`,
    paragraphs,
    sourceNote:
      "本報告由本站確定性規則引擎在你的瀏覽器本地生成：引用上面這張真實排盤資料，不含大模型、不髮網絡請求、不計次數。合婚、複合、子女緣、流年四題免費；財運題的雲端深度報告屬會員項，會員方案開通前暫不可用。命理解讀供參考娛樂，不構成醫療、財務或法律建議。",
  };
}
