// 紫微斗数安星 —— 用 iztro（维护中的紫微斗数排盘库）安十二宫主星，
// 历法换算与农历文本复用 lunar-typescript。纯本地计算，无网络请求。
// 锚点：2000-01-01 12:00（午时）排得 农历11月 / 命宫·午（紫微坐守）/
// 土五局 / 夫妻宫在辰，与手工安星一致。
import { astro } from "iztro";
import { Solar } from "lunar-typescript";
import { parseTimeHM } from "./ziwei-time";

export type ZiweiErrorKey =
  | "baziErrYear" | "baziErrMonth" | "baziErrDay" | "baziErrDate"
  | "baziErrTime" | "baziErrTimeFormat" | "baziErrRange";

export interface ZiweiPalace {
  name: string; // 命宫 / 兄弟宫 / …
  branch: string; // 午
  stars: string[]; // 主星名（可空）
  sentence: string; // 一句话简读
}

export interface ZiweiResult {
  lunarText: string; // 农历11月廿五（闰月带「闰」）
  lunarMonthText: string; // 农历11月
  fiveElements: string; // 土五局
  soulPalaceBranch: string; // 午
  soulPalaceLabel: string; // 命宫·午
  soulStar: string; // 命主星
  bodyStar: string; // 身主星
  palaces: ZiweiPalace[];
  lateZi: boolean;
  notes: string[];
}

export type ZiweiOutcome = { ok: true; result: ZiweiResult } | { ok: false; error: ZiweiErrorKey };

const PALACE_ROLES: Record<string, string> = {
  命宫: "性情与一生总貌",
  兄弟宫: "兄弟姐妹之缘",
  夫妻宫: "婚姻感情之象",
  子女宫: "子女与学生晚辈之缘",
  财帛宫: "财运与理财方式",
  疾厄宫: "健康与身心状态",
  迁移宫: "外出、远行与机遇",
  仆役宫: "朋友与人际往来",
  官禄宫: "事业与职场之象",
  田宅宫: "家宅与不动产",
  福德宫: "精神生活与福分",
  父母宫: "父母与长辈之缘",
};

const MAIN_STAR_NOTES: Record<string, string> = {
  紫微: "帝星坐守，气度雍容，天生带一点主事之姿。",
  天机: "机星主巧思，思路灵活，善于谋动。",
  太阳: "太阳主光明，热忱外放，乐于担当。",
  武曲: "武曲财星，行事果决，重实际。",
  天同: "天同福星，性情温和，知足常乐。",
  廉贞: "廉贞次桃花，感性与原则并存。",
  天府: "天府库星，稳重护成，善守家业。",
  太阴: "太阴月华，心思细腻，亲缘情深。",
  贪狼: "贪狼多才多艺，好奇心与欲望并盛。",
  巨门: "巨门主口才，善辨是非，口业宜留三分。",
  天相: "天相印星，正直调和，是天然的辅弼。",
  天梁: "天梁荫星，老成持重，喜庇护他人。",
  七杀: "七杀将星，冲劲十足，宜养耐心。",
  破军: "破军先锋，敢破敢立，变动中开新局。",
};

const EMPTY_PALACE_NOTE = "本宫无主星，星情借对宫参看。";

/**
 * iztro 的时辰序号：0=早子时（00:00–01:00），1=丑，…，6=午，…，11=亥，
 * 12=晚子时（23:00–24:00）。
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

/** 排紫微命盘：农历月、命宫地支、五行局与十二宫主星。 */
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
  const leapPrefix = lunarMonthNum < 0 ? "闰" : "";
  const lunarMonthText = `农历${leapPrefix}${Math.abs(lunarMonthNum)}月`;
  const lunarText = `${lunarMonthText}${lunar.getDayInChinese()}`;

  const palaces: ZiweiPalace[] = astrolabe.palaces.map((palace) => {
    const stars = palace.majorStars.map((star) => star.name);
    const primary = stars.find((name) => name in MAIN_STAR_NOTES);
    const palaceName = palace.name.endsWith("宫") ? palace.name : `${palace.name}宫`;
    const role = PALACE_ROLES[palaceName] ?? palaceName;
    const note = primary ? MAIN_STAR_NOTES[primary] : EMPTY_PALACE_NOTE;
    return {
      name: palaceName,
      branch: palace.earthlyBranch,
      stars,
      sentence: palaceName === "命宫" ? note : `${role}：${note}`,
    };
  });

  const notes: string[] = [];
  if (lateZi) notes.push("出生在 23:00 之后，按晚子时安盘。");

  return {
    ok: true,
    result: {
      lunarText,
      lunarMonthText,
      fiveElements: astrolabe.fiveElementsClass,
      soulPalaceBranch: astrolabe.earthlyBranchOfSoulPalace,
      soulPalaceLabel: `命宫·${astrolabe.earthlyBranchOfSoulPalace}`,
      soulStar: astrolabe.soul,
      bodyStar: astrolabe.body,
      palaces,
      lateZi,
      notes,
    },
  };
}
