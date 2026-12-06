// 八字排盘核心计算 —— 全部在访客浏览器本地完成，排盘结果由本站服务器返回。
//
// 职责：公历 → 农历换算、四柱排盘（含晚子时日柱进位）、真太阳时与历史
// 夏令时校正、五行分布、十神、以及本地简读句库。历法数据来自
// lunar-typescript（6tail 的 lunar 库，1900–2100 万年历），晚子时按
// 「日柱进位到次日」的流派（EightChar.setSect(1)）。
// 一个可验证的锚点：1949-10-01 为甲子日；2000-01-01 12:00（北京）排得
// 己卯年 丙子月 戊午日 戊午时，五行 木1 火3 土3 金0 水1。
import { Solar } from "lunar-typescript";

export type Wuxing = "木" | "火" | "土" | "金" | "水";

export const STEMS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"] as const;
export const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"] as const;

export const STEM_ELEMENT: Record<string, Wuxing> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土",
  庚: "金", 辛: "金", 壬: "水", 癸: "水",
};
export const BRANCH_ELEMENT: Record<string, Wuxing> = {
  子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火",
  午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水",
};
export const BRANCH_ANIMAL: Record<string, string> = {
  子: "鼠", 丑: "牛", 寅: "虎", 卯: "兔", 辰: "龙", 巳: "蛇",
  午: "马", 未: "羊", 申: "猴", 酉: "鸡", 戌: "狗", 亥: "猪",
};
export const WUXING_ORDER: Wuxing[] = ["木", "火", "土", "金", "水"];

// 地支六冲：子午、丑未、寅申、卯酉、辰戌、巳亥。
const CLASH_SET = new Set(["子午", "丑未", "寅申", "卯酉", "辰戌", "巳亥"]);

// 五行相生环：木→火→土→金→水→木。
const GENERATES: Record<Wuxing, Wuxing> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
// 五行相克：木克土、土克水、水克火、火克金、金克木。
const CONQUERS: Record<Wuxing, Wuxing> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

// 中国历史夏令时（1986–1991）：钟表时间在夏令时段内比标准时快 1 小时。
const DST_WINDOWS: Array<[number, number, number, number, number]> = [
  // [年, 起始月, 起始日, 结束月, 结束日]
  [1986, 5, 4, 9, 14],
  [1987, 4, 12, 9, 13],
  [1988, 4, 10, 9, 11],
  [1989, 4, 16, 9, 17],
  [1990, 4, 15, 9, 16],
  [1991, 4, 14, 9, 15],
];

/** 该日期若处在中国夏令时段内，钟表时间比标准时快 60 分钟。 */
export function chinaDstOffsetMinutes(year: number, month: number, day: number): number {
  const win = DST_WINDOWS.find(([y]) => y === year);
  if (!win) return 0;
  const [, sm, sd, em, ed] = win;
  const key = month * 100 + day;
  return key >= sm * 100 + sd && key <= em * 100 + ed ? 60 : 0;
}

// 常用城市经度（东经）。用于真太阳时的经度改正：每偏东 1° 加 4 分钟。
export const CITY_LONGITUDE: Record<string, number> = {
  北京: 116.41, 上海: 121.47, 广州: 113.26, 深圳: 114.06, 成都: 104.07,
  重庆: 106.55, 杭州: 120.16, 南京: 118.78, 武汉: 114.31, 西安: 108.94,
  天津: 117.20, 沈阳: 123.43, 哈尔滨: 126.53, 大连: 121.62, 长春: 125.32,
  乌鲁木齐: 87.62, 拉萨: 91.11, 昆明: 102.71, 贵阳: 106.63, 南宁: 108.37,
  长沙: 112.94, 郑州: 113.63, 石家庄: 114.51, 太原: 112.55, 济南: 117.12,
  青岛: 120.38, 合肥: 117.28, 福州: 119.30, 厦门: 118.09, 南昌: 115.86,
  兰州: 103.83, 西宁: 101.78, 银川: 106.23, 呼和浩特: 111.67, 海口: 110.32,
  三亚: 109.51, 香港: 114.17, 澳门: 113.55, 台北: 121.56, 高雄: 120.30,
  苏州: 120.58, 无锡: 120.31, 宁波: 121.55, 温州: 120.70, 佛山: 113.12,
  东莞: 113.75, 珠海: 113.58, 洛阳: 112.45, 包头: 109.84, 鞍山: 122.99,
};

export interface ResolvedPlace {
  name: string;
  longitude: number | null;
  matched: boolean;
}

/** 按城市名查经度；未识别时返回 null（按东经 120° 处理并在界面提示）。 */
export function resolvePlace(place: string): ResolvedPlace {
  const name = place.trim().replace(/市$/, "");
  if (!name) return { name: "", longitude: null, matched: false };
  if (CITY_LONGITUDE[name] != null) return { name, longitude: CITY_LONGITUDE[name], matched: true };
  const hit = Object.keys(CITY_LONGITUDE).find((city) => city.includes(name) || name.includes(city));
  if (hit) return { name: hit, longitude: CITY_LONGITUDE[hit], matched: true };
  return { name, longitude: null, matched: false };
}

/** 均时差（equation of time，分钟）：真太阳时 = 平太阳时 + 均时差。 */
export function equationOfTimeMinutes(year: number, month: number, day: number): number {
  const start = Date.UTC(year, month - 1, day);
  const doy = Math.floor((start - Date.UTC(year, 0, 1)) / 86400000) + 1;
  const b = (2 * Math.PI * (doy - 81)) / 364;
  return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
}

export interface CorrectedClock {
  minutes: number; // 校正后的当日分钟数，可能 <0 或 ≥1440（跨日）
  dayShift: number; // -1 / 0 / 1
  dstApplied: boolean;
}

/**
 * 钟表时间 → 真太阳时（分钟）：先减去历史夏令时的 1 小时，再加经度改正
 * ((经度−120°)×4 分钟) 与均时差。跨日时给出 dayShift。
 */
export function trueSolarMinutes(
  year: number, month: number, day: number, clockMinutes: number, longitude: number | null,
): CorrectedClock {
  const dst = chinaDstOffsetMinutes(year, month, day);
  const lonCorr = longitude != null ? (longitude - 120) * 4 : 0;
  const eot = equationOfTimeMinutes(year, month, day);
  const total = clockMinutes - dst + lonCorr + eot;
  let dayShift = 0;
  let minutes = total;
  if (total < 0) { minutes = total + 1440; dayShift = -1; }
  else if (total >= 1440) { minutes = total - 1440; dayShift = 1; }
  return { minutes, dayShift, dstApplied: dst > 0 };
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** 时支序号（子=0）：23:00–01:00 为子，每两小时一辰。 */
export function hourBranchIndex(hour: number): number {
  return hour === 23 || hour === 0 ? 0 : Math.floor((hour + 1) / 2);
}

export const SHICHEN_NAMES = ["子时", "丑时", "寅时", "卯时", "辰时", "巳时", "午时", "未时", "申时", "酉时", "戌时", "亥时"];

export type BaziErrorKey =
  | "baziErrYear" | "baziErrMonth" | "baziErrDay" | "baziErrDate"
  | "baziErrTime" | "baziErrTimeFormat" | "baziErrPlace" | "baziErrRange";

export interface BaziRequest {
  year: number | null;
  month: number | null;
  day: number | null;
  time: string; // "HH:MM"
  hourUnknown: boolean;
  place: string;
}

export interface PillarInfo {
  gan: string;
  zhi: string;
  label: string; // 己卯
  display: string; // 己卯年 / 丙子月 / 戊午日 / 戊午时
  shiShen: string | null; // 十神（相对日主）；日主自身为 null
  sentence: string; // 本地句库简读
}

export interface BaziResult {
  pillars: { year: PillarInfo; month: PillarInfo; day: PillarInfo; hour: PillarInfo | null };
  fiveElements: Record<Wuxing, number>;
  fiveElementsText: string; // 木1 火3 土3 金0 水1
  overview: string;
  lunarText: string; // 农历一九九九年冬月廿五
  lunarMonthDay: string; // 冬月廿五
  animal: string; // 兔
  dayMaster: string; // 戊
  shiChenText: string; // 午时 / （时辰未知）
  trueSolarText: string; // 真太阳时 11:42（经度与均时差改正后）
  lateZi: boolean;
  notes: string[]; // 晚子时/时辰未知/夏令时/未识别城市等提示
  chartJson: {
    solar: string; lunar: string;
    pillars: { year: string; month: string; day: string; hour: string | null };
    fiveElements: Record<Wuxing, number>;
    dayMaster: string;
    trueSolar: string;
    place: string;
  };
}

export type BaziOutcome = { ok: true; result: BaziResult } | { ok: false; error: BaziErrorKey };

export const GOD_NOTES: Record<string, string> = {
  比肩: "自立自强，同辈助力分明。",
  劫财: "行动果决，财来财去需留意。",
  食神: "才艺与口福之星，表达从容。",
  伤官: "聪明外露，锋芒宜收三分。",
  偏财: "活财机会多，善抓时机。",
  正财: "勤俭务实之财，积少成多。",
  七杀: "压力中见魄力，宜化压为进。",
  正官: "守规矩得名分，责任在肩。",
  偏印: "悟性独特，宜深耕一门。",
  正印: "有学识庇护，贵人多助。",
};

/** 十神：日主之外的天干，按五行生克与阴阳同异命名。 */
export function tenGod(dayStem: string, other: string): string {
  if (dayStem === other) return "比肩";
  const dEl = STEM_ELEMENT[dayStem];
  const oEl = STEM_ELEMENT[other];
  const dYang = STEMS.indexOf(dayStem as (typeof STEMS)[number]) % 2 === 0;
  const oYang = STEMS.indexOf(other as (typeof STEMS)[number]) % 2 === 0;
  const samePolarity = dYang === oYang;
  if (oEl === dEl) return samePolarity ? "比肩" : "劫财";
  if (GENERATES[dEl] === oEl) return samePolarity ? "食神" : "伤官";
  if (CONQUERS[dEl] === oEl) return samePolarity ? "偏财" : "正财";
  if (CONQUERS[oEl] === dEl) return samePolarity ? "七杀" : "正官";
  return samePolarity ? "偏印" : "正印";
}

function branchClash(a: string, b: string): boolean {
  return CLASH_SET.has(a + b) || CLASH_SET.has(b + a);
}

export function dayBranchClash(aZhi: string, bZhi: string): string | null {
  return branchClash(aZhi, bZhi) ? `${aZhi}${bZhi}相冲` : null;
}

function parseClock(time: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2}):(\d{1,2})$/.exec(time.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

function pillarSentence(role: "year" | "month" | "day" | "hour", label: string, animal: string | null): string {
  switch (role) {
    case "year": return animal ? `年柱${label}（属${animal}）：祖上根基与早年环境之源。` : `年柱${label}：祖上根基与早年环境之源。`;
    case "month": return `月柱${label}：父母宫与青年运，月令之气贯穿全局。`;
    case "day": return `日柱${label}：日主自坐${label[1]}，代表本人本命气质。`;
    case "hour": return `时柱${label}：晚年景况与子女缘分之所。`;
  }
}

function validate(req: BaziRequest, requirePlace: boolean): BaziErrorKey | null {
  if (req.year == null || Number.isNaN(req.year)) return "baziErrYear";
  if (req.month == null || Number.isNaN(req.month)) return "baziErrMonth";
  if (req.day == null || Number.isNaN(req.day)) return "baziErrDay";
  if (req.year < 1901 || req.year > 2050) return "baziErrRange";
  if (req.month < 1 || req.month > 12) return "baziErrMonth";
  if (req.day < 1 || req.day > 31) return "baziErrDay";
  if (!req.hourUnknown) {
    if (!parseClock(req.time)) {
      return req.time.trim() === "" ? "baziErrTime" : "baziErrTimeFormat";
    }
  }
  if (requirePlace && req.place.trim() === "") return "baziErrPlace";
  return null;
}

interface Chart {
  pillarStrings: { year: string; month: string; day: string; hour: string | null };
  lunarText: string;
  lunarMonthDay: string;
  animal: string;
  lateZi: boolean;
  shiChenIndex: number | null;
  correctedMinutes: number | null;
  dstApplied: boolean;
  placeResolved: ResolvedPlace;
}

function rawChart(req: BaziRequest, requirePlace: boolean): { ok: true; chart: Chart } | { ok: false; error: BaziErrorKey } {
  const error = validate(req, requirePlace);
  if (error) return { ok: false, error };

  const hour = req.hourUnknown ? 12 : parseClock(req.time)!.hour;
  const minute = req.hourUnknown ? 0 : parseClock(req.time)!.minute;
  const place = resolvePlace(req.place);

  // 1) 钟表时间 → 真太阳时（分钟），跨日进位。
  const clockMinutes = hour * 60 + minute;
  const corrected = trueSolarMinutes(req.year!, req.month!, req.day!, clockMinutes, place.longitude);

  // 2) 换算日期（跨日时前进/后退一天）。
  let solar = Solar.fromYmd(req.year!, req.month!, req.day!);
  if (corrected.dayShift !== 0) solar = solar.nextDay(corrected.dayShift);
  let lunar = solar.getLunar();

  try {
    lunar = Solar.fromYmdHms(solar.getYear(), solar.getMonth(), solar.getDay(), Math.floor(corrected.minutes / 60), corrected.minutes % 60, 0).getLunar();
  } catch {
    return { ok: false, error: "baziErrDate" };
  }

  // 3) 四柱。晚子时（真太阳时 23:00 之后）日柱进位到次日（流派一）。
  const ec = lunar.getEightChar();
  ec.setSect(1);
  const lateZi = !req.hourUnknown && corrected.minutes >= 23 * 60;
  const pillarStrings = {
    year: ec.getYear(),
    month: ec.getMonth(),
    day: ec.getDay(),
    hour: req.hourUnknown ? null : ec.getTime(),
  };
  return {
    ok: true,
    chart: {
      pillarStrings,
      lunarText: `农历${lunar.getYearInChinese()}年${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
      lunarMonthDay: `${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
      animal: BRANCH_ANIMAL[pillarStrings.year[1]] ?? "",
      lateZi,
      shiChenIndex: req.hourUnknown ? null : hourBranchIndex(Math.floor(corrected.minutes / 60)),
      correctedMinutes: corrected.minutes,
      dstApplied: corrected.dstApplied,
      placeResolved: place,
    },
  };
}

function buildResult(req: BaziRequest, chart: Chart): BaziResult {
  const { pillarStrings } = chart;
  const dayGan = pillarStrings.day[0];
  const counts: Record<Wuxing, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  const chars = [pillarStrings.year, pillarStrings.month, pillarStrings.day, pillarStrings.hour ?? ""].join("");
  for (const ch of chars) {
    const el = STEM_ELEMENT[ch] ?? BRANCH_ELEMENT[ch];
    if (el) counts[el] += 1;
  }
  const fiveElementsText = WUXING_ORDER.map((el) => `${el}${counts[el]}`).join(" ");

  const makePillar = (label: string, role: "year" | "month" | "day" | "hour"): PillarInfo => ({
    gan: label[0],
    zhi: label[1],
    label,
    display: label + { year: "年", month: "月", day: "日", hour: "时" }[role],
    shiShen: role === "day" ? null : tenGod(dayGan, label[0]),
    sentence: pillarSentence(role, label, role === "year" ? chart.animal : null),
  });

  const pillars = {
    year: makePillar(pillarStrings.year, "year"),
    month: makePillar(pillarStrings.month, "month"),
    day: makePillar(pillarStrings.day, "day"),
    hour: pillarStrings.hour ? makePillar(pillarStrings.hour, "hour") : null,
  };

  // 每柱十神一句简读（年、月、时干的十神）。
  const godLines = (["year", "month", "hour"] as const)
    .map((role) => pillars[role])
    .filter((p): p is PillarInfo => p != null && p.shiShen != null)
    .map((p) => `${p.display.slice(0, 2)}（${p.zhi}）天干${p.gan}为「${p.shiShen}」：${GOD_NOTES[p.shiShen!]}`);

  const dominant = WUXING_ORDER.filter((el) => counts[el] >= 3);
  const missing = WUXING_ORDER.filter((el) => counts[el] === 0);
  const overviewParts = [
    `日主${dayGan}（${STEM_ELEMENT[dayGan]}）。`,
    dominant.length ? `五行以${dominant.join("、")}为旺。` : "",
    missing.length ? `${missing.join("、")}弱，命局缺${missing.join("、")}。` : "",
    ...godLines,
  ];
  const overview = overviewParts.filter(Boolean).join("");

  const notes: string[] = [];
  if (chart.lateZi) {
    notes.push("出生在真太阳时 23:00 之后，按晚子时计：日柱已进位到次日。");
  }
  if (req.hourUnknown) {
    notes.push("时辰未知：时柱留空，年、月、日三柱照常排出；时柱相关论断（晚运、子女缘）暂缺。");
  }
  if (chart.dstApplied) {
    notes.push("出生时间处在中国夏令时段（1986–1991），已按钟表时间减 1 小时校正。");
  }
  if (req.place.trim() !== "" && !chart.placeResolved.matched) {
    notes.push(`未识别出生地「${chart.placeResolved.name}」，按北京时间东经120°排盘；可改用常见城市名获得真太阳时改正。`);
  }

  const shiChenText = chart.shiChenIndex == null ? "（时辰未知）" : SHICHEN_NAMES[chart.shiChenIndex];
  const trueSolarText = req.hourUnknown || chart.correctedMinutes == null
    ? ""
    : `真太阳时 ${formatMinutes(chart.correctedMinutes)}（${chart.placeResolved.matched ? `东经${chart.placeResolved.longitude}°，${chart.placeResolved.name}` : "东经120°"}，已含均时差）`;

  return {
    pillars,
    fiveElements: counts,
    fiveElementsText,
    overview,
    lunarText: chart.lunarText,
    lunarMonthDay: chart.lunarMonthDay,
    animal: chart.animal,
    dayMaster: dayGan,
    shiChenText,
    trueSolarText,
    lateZi: chart.lateZi,
    notes,
    chartJson: {
      solar: `${req.year}-${req.month}-${req.day} ${req.time}`,
      lunar: chart.lunarText,
      pillars: pillarStrings,
      fiveElements: counts,
      dayMaster: dayGan,
      trueSolar: trueSolarText,
      place: req.place.trim(),
    },
  };
}

/** 排八字：返回完整盘面或一个错误键（由界面按 ui-strings 翻成提示文字）。 */
export function computeBazi(req: BaziRequest, options?: { requirePlace?: boolean }): BaziOutcome {
  const requirePlace = options?.requirePlace ?? true;
  const raw = rawChart(req, requirePlace);
  if (!raw.ok) return raw;
  return { ok: true, result: buildResult(req, raw.chart) };
}
