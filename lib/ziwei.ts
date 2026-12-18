// 紫微斗數安星 —— 用 iztro（維護中的紫微斗數排盤庫）安十二宮主星，
// 曆法換算與農曆文本複用 lunar-typescript。純本地計算，無網路請求。
// 錨點：2000-01-01 12:00（午時）排得 農曆11月 / 命宮·午（紫微坐守）/
// 土五局 / 夫妻宮在辰，與手工安星一致。
import { astro } from "iztro";
import { Solar } from "lunar-typescript";
import { parseTimeHM } from "./ziwei-time";

export type ZiweiErrorKey =
  | "baziErrYear" | "baziErrMonth" | "baziErrDay" | "baziErrDate"
  | "baziErrTime" | "baziErrTimeFormat" | "baziErrRange";

export interface ZiweiPalace {
  name: string; // 命宮 / 兄弟宮 / …
  branch: string; // 午
  stars: string[]; // 主星名（可空）
  sentence: string; // 一句話簡讀
}

export interface ZiweiResult {
  lunarText: string; // 農曆11月廿五（閏月帶「閏」）
  lunarMonthText: string; // 農曆11月
  fiveElements: string; // 土五局
  soulPalaceBranch: string; // 午
  soulPalaceLabel: string; // 命宮·午
  soulStar: string; // 命主星
  bodyStar: string; // 身主星
  palaces: ZiweiPalace[];
  lateZi: boolean;
  notes: string[];
}

export type ZiweiOutcome = { ok: true; result: ZiweiResult } | { ok: false; error: ZiweiErrorKey };

const PALACE_ROLES: Record<string, string> = {
  命宮: "性情與一生總貌",
  兄弟宮: "兄弟姐妹之緣",
  夫妻宮: "婚姻感情之象",
  子女宮: "子女與學生晚輩之緣",
  財帛宮: "財運與理財方式",
  疾厄宮: "健康與身心狀態",
  遷移宮: "外出、遠行與機遇",
  僕役宮: "朋友與人際往來",
  官祿宮: "事業與職場之象",
  田宅宮: "家宅與不動產",
  福德宮: "精神生活與福分",
  父母宮: "父母與長輩之緣",
};

const MAIN_STAR_NOTES: Record<string, string> = {
  紫微: "帝星坐守，氣度雍容，天生帶一點主事之姿。",
  天機: "機星主巧思，思路靈活，善於謀動。",
  太陽: "太陽主光明，熱忱外放，樂於擔當。",
  武曲: "武曲財星，行事果決，重實際。",
  天同: "天同福星，性情溫和，知足常樂。",
  廉貞: "廉貞次桃花，感性與原則並存。",
  天府: "天府庫星，穩重護成，善守家業。",
  太陰: "太陰月華，心思細膩，親緣情深。",
  貪狼: "貪狼多才多藝，好奇心與慾望並盛。",
  巨門: "巨門主口才，善辨是非，口業宜留三分。",
  天相: "天相印星，正直調和，是天然的輔弼。",
  天梁: "天梁蔭星，老成持重，喜庇護他人。",
  七殺: "七殺將星，衝勁十足，宜養耐心。",
  破軍: "破軍先鋒，敢破敢立，變動中開新局。",
};

const EMPTY_PALACE_NOTE = "本宮無主星，星情借對宮參看。";

/**
 * iztro 的時辰序號：0=早子時（00:00–01:00），1=醜，…，6=午，…，11=亥，
 * 12=晚子時（23:00–24:00）。
 */
export function timeIndexForIztro(hour: number): number {
  if (hour === 23) return 12;
  if (hour === 0) return 0;
  return Math.floor((hour + 1) / 2);
}

function validate(year: number | null, month: number | null, day: number | null, time: string): ZiweiErrorKey | null {
  if (year == null || Number.isNaN(year)) return "baziErrYear";
  if (month == null || Number.isNaN(month)) return "baziErrMonth";
  if (day == null || Number.isNaN(day)) return "baziErrDay";
  if (year < 1901 || year > 2050) return "baziErrRange";
  if (month < 1 || month > 12) return "baziErrMonth";
  if (day < 1 || day > 31) return "baziErrDay";
  const hm = parseTimeHM(time);
  if (!hm) return time.trim() === "" ? "baziErrTime" : "baziErrTimeFormat";
  return null;
}

/** 排紫微命盤：農曆月、命宮地支、五行局與十二宮主星。 */
export function computeZiwei(
  year: number | null, month: number | null, day: number | null, time: string,
): ZiweiOutcome {
  const error = validate(year, month, day, time);
  if (error) return { ok: false, error };
  const hm = parseTimeHM(time)!;
  const timeIndex = timeIndexForIztro(hm.hour);
  const lateZi = hm.hour === 23;

  let astrolabe;
  try {
    astrolabe = astro.bySolar(`${year}-${month}-${day}`, timeIndex, "男", true, "zh-CN");
  } catch {
    return { ok: false, error: "baziErrDate" };
  }

  const lunar = Solar.fromYmd(year!, month!, day!).getLunar();
  const lunarMonthNum = lunar.getMonth();
  const leapPrefix = lunarMonthNum < 0 ? "閏" : "";
  const lunarMonthText = `農曆${leapPrefix}${Math.abs(lunarMonthNum)}月`;
  const lunarText = `${lunarMonthText}${lunar.getDayInChinese()}`;

  const palaces: ZiweiPalace[] = astrolabe.palaces.map((palace) => {
    const stars = palace.majorStars.map((star) => star.name);
    const primary = stars.find((name) => name in MAIN_STAR_NOTES);
    const palaceName = palace.name.endsWith("宮") ? palace.name : `${palace.name}宮`;
    const role = PALACE_ROLES[palaceName] ?? palaceName;
    const note = primary ? MAIN_STAR_NOTES[primary] : EMPTY_PALACE_NOTE;
    return {
      name: palaceName,
      branch: palace.earthlyBranch,
      stars,
      sentence: palaceName === "命宮" ? note : `${role}：${note}`,
    };
  });

  const notes: string[] = [];
  if (lateZi) notes.push("出生在 23:00 之後，按晚子時安盤。");

  return {
    ok: true,
    result: {
      lunarText,
      lunarMonthText,
      fiveElements: astrolabe.fiveElementsClass,
      soulPalaceBranch: astrolabe.earthlyBranchOfSoulPalace,
      soulPalaceLabel: `命宮·${astrolabe.earthlyBranchOfSoulPalace}`,
      soulStar: astrolabe.soul,
      bodyStar: astrolabe.body,
      palaces,
      lateZi,
      notes,
    },
  };
}
