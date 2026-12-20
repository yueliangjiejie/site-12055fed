// 八字排盤核心計算 —— 全部在訪客瀏覽器本地完成，不發出網路請求。
//
// 職責：公曆 → 農曆換算、四柱排盤（含晚子時日柱進位）、真太陽時校正、
// 五行分佈、十神、以及本地簡讀句庫。曆法資料來自
// lunar-typescript（6tail 的 lunar 庫，1900–2100 萬年曆），晚子時按
// 「日柱進位到次日」的流派（EightChar.setSect(1)）。
// 一個可驗證的錨點：1949-10-01 為甲子日；2000-01-01 12:00（北京）排得
// 己卯年 丙子月 戊午日 戊午時，五行 木1 火3 土3 金0 水1。
import { Solar } from "lunar-typescript";

export type Wuxing = "木" | "火" | "土" | "金" | "水";

export const STEMS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"] as const;
export const BRANCHES = ["子", "醜", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"] as const;

export const STEM_ELEMENT: Record<string, Wuxing> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土",
  庚: "金", 辛: "金", 壬: "水", 癸: "水",
};
export const BRANCH_ELEMENT: Record<string, Wuxing> = {
  子: "水", 醜: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火",
  午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水",
};
export const BRANCH_ANIMAL: Record<string, string> = {
  子: "鼠", 醜: "牛", 寅: "虎", 卯: "兔", 辰: "龍", 巳: "蛇",
  午: "馬", 未: "羊", 申: "猴", 酉: "雞", 戌: "狗", 亥: "豬",
};
export const WUXING_ORDER: Wuxing[] = ["木", "火", "土", "金", "水"];

// 地支六沖：子午、醜未、寅申、卯酉、辰戌、巳亥。
const CLASH_SET = new Set(["子午", "醜未", "寅申", "卯酉", "辰戌", "巳亥"]);

// 五行相生環：木→火→土→金→水→木。
const GENERATES: Record<Wuxing, Wuxing> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
// 五行相剋：木克土、土克水、水克火、火克金、金克木。
const CONQUERS: Record<Wuxing, Wuxing> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

// 中國歷史夏令時（1986–1991）：鐘錶時間在夏令時段內比標準時快 1 小時。
const DST_WINDOWS: Array<[number, number, number, number, number]> = [
  // [年, 起始月, 起始日, 結束月, 結束日]
  [1986, 5, 4, 9, 14],
  [1987, 4, 12, 9, 13],
  [1988, 4, 10, 9, 11],
  [1989, 4, 16, 9, 17],
  [1990, 4, 15, 9, 16],
  [1991, 4, 14, 9, 15],
];

/** 該日期若處在中國夏令時段內，鐘錶時間比標準時快 60 分鐘。 */
export function chinaDstOffsetMinutes(year: number, month: number, day: number): number {
  const win = DST_WINDOWS.find(([y]) => y === year);
  if (!win) return 0;
  const [, sm, sd, em, ed] = win;
  const key = month * 100 + day;
  return key >= sm * 100 + sd && key <= em * 100 + ed ? 60 : 0;
}

// 常用城市經度（東經）。用於真太陽時的經度改正：每偏東 1° 加 4 分鐘。
export const CITY_LONGITUDE: Record<string, number> = {
  北京: 116.41, 上海: 121.47, 廣州: 113.26, 深圳: 114.06, 成都: 104.07,
  重慶: 106.55, 杭州: 120.16, 南京: 118.78, 武漢: 114.31, 西安: 108.94,
  天津: 117.20, 瀋陽: 123.43, 哈爾濱: 126.53, 大連: 121.62, 長春: 125.32,
  烏魯木齊: 87.62, 拉薩: 91.11, 昆明: 102.71, 貴陽: 106.63, 南寧: 108.37,
  長沙: 112.94, 鄭州: 113.63, 石家莊: 114.51, 太原: 112.55, 濟南: 117.12,
  青島: 120.38, 合肥: 117.28, 福州: 119.30, 廈門: 118.09, 南昌: 115.86,
  蘭州: 103.83, 西寧: 101.78, 銀川: 106.23, 呼和浩特: 111.67, 海口: 110.32,
  三亞: 109.51, 香港: 114.17, 澳門: 113.55,
  // 台灣出生地（站主整版要求：一律 UTC+8，不套用中國夏令時間；繁簡寫法都收）。
  臺北: 121.56, 台北: 121.56, 新北: 121.67, 桃園: 121.22, 臺中: 120.68, 台中: 120.68,
  臺南: 120.21, 台南: 120.21, 高雄: 120.30, 基隆: 121.75, 新竹: 120.98,
  嘉義: 120.45, 宜蘭: 121.75, 花蓮: 121.60, 臺東: 121.15, 台東: 121.15,
  屏東: 120.49, 苗栗: 120.82, 彰化: 120.54, 南投: 120.68, 雲林: 120.54,
  澎湖: 119.58, 金門: 118.32, 馬祖: 119.94,
  蘇州: 120.58, 無錫: 120.31, 寧波: 121.55, 溫州: 120.70, 佛山: 113.12,
  東莞: 113.75, 珠海: 113.58, 洛陽: 112.45, 包頭: 109.84, 鞍山: 122.99,
};

export interface ResolvedPlace {
  name: string;
  longitude: number | null;
  matched: boolean;
}

/** 按城市名查經度；未識別時返回 null（按東經 120° 處理並在介面提示）。 */
export function resolvePlace(place: string): ResolvedPlace {
  const name = place.trim().replace(/市$/, "");
  if (!name) return { name: "", longitude: null, matched: false };
  if (CITY_LONGITUDE[name] != null) return { name, longitude: CITY_LONGITUDE[name], matched: true };
  const hit = Object.keys(CITY_LONGITUDE).find((city) => city.includes(name) || name.includes(city));
  if (hit) return { name: hit, longitude: CITY_LONGITUDE[hit], matched: true };
  return { name, longitude: null, matched: false };
}

/** 均時差（equation of time，分鐘）：真太陽時 = 平太陽時 + 均時差。 */
export function equationOfTimeMinutes(year: number, month: number, day: number): number {
  const start = Date.UTC(year, month - 1, day);
  const doy = Math.floor((start - Date.UTC(year, 0, 1)) / 86400000) + 1;
  const b = (2 * Math.PI * (doy - 81)) / 364;
  return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
}

export interface CorrectedClock {
  minutes: number; // 校正後的當日分鐘數，可能 <0 或 ≥1440（跨日）
  dayShift: number; // -1 / 0 / 1
  dstApplied: boolean;
}

/**
 * 鐘錶時間 → 真太陽時（分鐘）：時區一律 UTC+8，不套用任何夏令時間；
 * ((經度−120°)×4 分鐘) 與均時差。跨日時給出 dayShift。
 */
export function trueSolarMinutes(
  year: number, month: number, day: number, clockMinutes: number, longitude: number | null,
): CorrectedClock {
    const lonCorr = longitude != null ? (longitude - 120) * 4 : 0;
  const eot = equationOfTimeMinutes(year, month, day);
  // 先成整數分鐘：曆法庫只收整數時分，小數分鐘會誤觸發「這個日期不存在」。
  // 取整後再判跨日（如 23:59:48 → 1440 → 次日 00:00；00:00:12 → 0，不誤跨日）。
  const total = Math.round(clockMinutes + lonCorr + eot);
  let dayShift = 0;
  let minutes = total;
  if (total < 0) { minutes = total + 1440; dayShift = -1; } else if (total >= 1440) { minutes = total - 1440; dayShift = 1; }
  return { minutes, dayShift, dstApplied: false };
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** 時支序號（子=0）：23:00–01:00 為子，每兩小時一辰。 */
export function hourBranchIndex(hour: number): number {
  return hour === 23 || hour === 0 ? 0 : Math.floor((hour + 1) / 2);
}

export const SHICHEN_NAMES = ["子時", "丑時", "寅時", "卯時", "辰時", "巳時", "午時", "未時", "申時", "酉時", "戌時", "亥時"];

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
  display: string; // 己卯年 / 丙子月 / 戊午日 / 戊午時
  shiShen: string | null; // 十神（相對日主）；日主自身為 null
  sentence: string; // 本地句庫簡讀
}

export interface BaziResult {
  pillars: { year: PillarInfo; month: PillarInfo; day: PillarInfo; hour: PillarInfo | null };
  fiveElements: Record<Wuxing, number>;
  fiveElementsText: string; // 木1 火3 土3 金0 水1
  overview: string;
  lunarText: string; // 農曆一九九九年冬月廿五
  lunarMonthDay: string; // 冬月廿五
  animal: string; // 兔
  dayMaster: string; // 戊
  shiChenText: string; // 午時 / （時辰未知）
  trueSolarText: string; // 真太陽時 11:42（經度與均時差改正後）
  lateZi: boolean;
  notes: string[]; // 晚子時/時辰未知/夏令時/未識別城市等提示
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
  比肩: "自立自強，同輩助力分明。",
  劫財: "行動果決，財來財去需留意。",
  食神: "才藝與口福之星，表達從容。",
  傷官: "聰明外露，鋒芒宜收三分。",
  偏財: "活財機會多，善抓時機。",
  正財: "勤儉務實之財，積少成多。",
  七殺: "壓力中見魄力，宜化壓為進。",
  正官: "守規矩得名分，責任在肩。",
  偏印: "悟性獨特，宜深耕一門。",
  正印: "有學識庇護，貴人多助。",
};

/** 十神：日主之外的天干，按五行生剋與陰陽同異命名。 */
export function tenGod(dayStem: string, other: string): string {
  if (dayStem === other) return "比肩";
  const dEl = STEM_ELEMENT[dayStem];
  const oEl = STEM_ELEMENT[other];
  const dYang = STEMS.indexOf(dayStem as (typeof STEMS)[number]) % 2 === 0;
  const oYang = STEMS.indexOf(other as (typeof STEMS)[number]) % 2 === 0;
  const samePolarity = dYang === oYang;
  if (oEl === dEl) return samePolarity ? "比肩" : "劫財";
  if (GENERATES[dEl] === oEl) return samePolarity ? "食神" : "傷官";
  if (CONQUERS[dEl] === oEl) return samePolarity ? "偏財" : "正財";
  if (CONQUERS[oEl] === dEl) return samePolarity ? "七殺" : "正官";
  return samePolarity ? "偏印" : "正印";
}

function branchClash(a: string, b: string): boolean {
  return CLASH_SET.has(a + b) || CLASH_SET.has(b + a);
}

export function dayBranchClash(aZhi: string, bZhi: string): string | null {
  return branchClash(aZhi, bZhi) ? `${aZhi}${bZhi}相沖` : null;
}

function parseClock(time: string): { hour: number; minute: number } | null {
  const raw = time.trim();
  const colon = /^(\d{1,2}):(\d{1,2})$/.exec(raw);
  if (colon) {
    const hour = Number(colon[1]);
    const minute = Number(colon[2]);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    return { hour, minute };
  }
  // 手機純數字鍵盤無法輸入冒號：0930、930 等三四位純數字讀作 09:30（時分上限照樣驗證）。
  const digits = /^(\d{3,4})$/.exec(raw);
  if (digits) {
    const s = digits[1];
    const hour = Number(s.slice(0, s.length - 2));
    const minute = Number(s.slice(-2));
    if (hour < 0 || hour > 23 || minute > 59) return null;
    return { hour, minute };
  }
  return null;
}

function pillarSentence(role: "year" | "month" | "day" | "hour", label: string, animal: string | null): string {
  switch (role) {
    case "year": return animal ? `年柱${label}（屬${animal}）：祖上根基與早年環境之源。` : `年柱${label}：祖上根基與早年環境之源。`;
    case "month": return `月柱${label}：父母宮與青年運，月令之氣貫穿全域性。`;
    case "day": return `日柱${label}：日主自坐${label[1]}，代表本人本命氣質。`;
    case "hour": return `時柱${label}：晚年景況與子女緣分之所。`;
  }
}

function validate(req: BaziRequest, requirePlace: boolean): BaziErrorKey | null {
  if (req.year == null || Number.isNaN(req.year)) return "baziErrYear";
  if (req.month == null || Number.isNaN(req.month)) return "baziErrMonth";
  if (req.day == null || Number.isNaN(req.day)) return "baziErrDay";
  if (req.year < 1901 || req.year > 2050) return "baziErrRange";
  if (req.month < 1 || req.month > 12) return "baziErrMonth";
  if (req.day < 1 || req.day > 31) return "baziErrDay";
  // 日溢出判定：大小月與平年閏日一律報錯，不得默算到另一日（如 02-30 → 03-02）。
  if (req.day > new Date(Date.UTC(req.year, req.month, 0)).getUTCDate()) return "baziErrDate";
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

  // 1) 鐘錶時間 → 真太陽時（分鐘），跨日進位。
  const clockMinutes = hour * 60 + minute;
  const corrected = trueSolarMinutes(req.year!, req.month!, req.day!, clockMinutes, place.longitude);

  // 2) 換算日期（跨日時前進/後退一天）。真正的無效日期（如 2 月 30 日）在此擋回 baziErrDate。
  let solar: Solar;
  try {
    solar = Solar.fromYmd(req.year!, req.month!, req.day!);
    if (corrected.dayShift !== 0) solar = solar.nextDay(corrected.dayShift);
  } catch {
    return { ok: false, error: "baziErrDate" };
  }
  let lunar = solar.getLunar();

  try {
    lunar = Solar.fromYmdHms(solar.getYear(), solar.getMonth(), solar.getDay(), Math.floor(corrected.minutes / 60), corrected.minutes % 60, 0).getLunar();
  } catch {
    return { ok: false, error: "baziErrDate" };
  }

  // 3) 四柱。晚子時（真太陽時 23:00 之後）日柱進位到次日（流派一）。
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
      lunarText: `農曆${lunar.getYearInChinese()}年${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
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
    display: label + { year: "年", month: "月", day: "日", hour: "時" }[role],
    shiShen: role === "day" ? null : tenGod(dayGan, label[0]),
    sentence: pillarSentence(role, label, role === "year" ? chart.animal : null),
  });

  const pillars = {
    year: makePillar(pillarStrings.year, "year"),
    month: makePillar(pillarStrings.month, "month"),
    day: makePillar(pillarStrings.day, "day"),
    hour: pillarStrings.hour ? makePillar(pillarStrings.hour, "hour") : null,
  };

  // 每柱十神一句簡讀（年、月、時乾的十神）。
  const godLines = (["year", "month", "hour"] as const)
    .map((role) => pillars[role])
    .filter((p): p is PillarInfo => p != null && p.shiShen != null)
    .map((p) => `${p.display.slice(0, 2)}（${p.zhi}）天干${p.gan}為「${p.shiShen}」：${GOD_NOTES[p.shiShen!]}`);

  const dominant = WUXING_ORDER.filter((el) => counts[el] >= 3);
  const missing = WUXING_ORDER.filter((el) => counts[el] === 0);
  const overviewParts = [
    `日主${dayGan}（${STEM_ELEMENT[dayGan]}）。`,
    dominant.length ? `五行以${dominant.join("、")}為旺。` : "",
    missing.length ? `${missing.join("、")}弱，命局缺${missing.join("、")}。` : "",
    ...godLines,
  ];
  const overview = overviewParts.filter(Boolean).join("");

  const notes: string[] = [];
  if (chart.lateZi) {
    notes.push("出生在真太陽時 23:00 之後，按晚子時計：日柱已進位到次日。");
  }
  if (req.hourUnknown) {
    notes.push("時辰未知：時柱留空，年、月、日三柱照常排出；時柱相關論斷（晚運、子女緣）暫缺。");
  }
  if (req.place.trim() !== "" && !chart.placeResolved.matched) {
    notes.push(`未識別出生地「${chart.placeResolved.name}」，按東經 120°（UTC+8）排盤；可改用常見城市名獲得真太陽時改正。`);
  }

  const shiChenText = chart.shiChenIndex == null ? "（時辰未知）" : SHICHEN_NAMES[chart.shiChenIndex];
  const trueSolarText = req.hourUnknown || chart.correctedMinutes == null
    ? ""
    : `真太陽時 ${formatMinutes(chart.correctedMinutes)}（${chart.placeResolved.matched ? `東經${chart.placeResolved.longitude}°，${chart.placeResolved.name}` : "東經120°"}，已含均時差）`;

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

/** 排八字：返回完整盤面或一個錯誤鍵（由介面按 ui-strings 翻成提示文字）。 */
export function computeBazi(req: BaziRequest, options?: { requirePlace?: boolean }): BaziOutcome {
  const requirePlace = options?.requirePlace ?? true;
  const raw = rawChart(req, requirePlace);
  if (!raw.ok) return raw;
  return { ok: true, result: buildResult(req, raw.chart) };
}
