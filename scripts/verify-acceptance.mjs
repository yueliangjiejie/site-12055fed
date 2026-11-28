// 验收样例核对脚本：跑全部工具验收样例 + 历法锚点（npx tsx scripts/verify-acceptance.mjs）。
import { computeBazi } from "../lib/bazi";
import { computeHehun } from "../lib/hehun";
import { computeZiwei } from "../lib/ziwei";

let passed = 0;
let failed = 0;

function check(name, fn) {
  const problem = fn();
  if (problem === null) {
    passed += 1;
    console.log("PASS", name);
  } else {
    failed += 1;
    console.log("FAIL", name, "->", problem);
  }
}

function baz(...a) {
  return computeBazi({ year: a[0], month: a[1], day: a[2], time: a[3], hourUnknown: !!a[4], place: a[5] || "" });
}

// 1. 八字基础样例：2000-1-1 12:00 北京 → 己卯年 丙子月 戊午日 戊午时，土3
check("bazi-basic", () => {
  const r = baz(2000, 1, 1, "12:00", false, "北京");
  if (!r.ok) return JSON.stringify(r);
  const t = JSON.stringify(r.result);
  const miss = ["己卯年", "丙子月", "戊午日", "戊午时", "土3", "木1 火3 土3 金0 水1", "农历", "真太阳时"].filter((s) => !t.includes(s));
  return miss.length === 0 ? null : "missing " + miss.join("|");
});

// 2. 晚子时：2000-1-1 23:30 → 日柱进位 己未 + 晚子时提示
check("bazi-late-zi", () => {
  const r = baz(2000, 1, 1, "23:30", false, "北京");
  if (!r.ok) return JSON.stringify(r);
  const t = JSON.stringify(r.result);
  const miss = ["己未日", "晚子时", "甲子时"].filter((s) => !t.includes(s));
  return miss.length === 0 ? null : "missing " + miss.join("|");
});

// 3. 时辰未知：时柱留空，年月日三柱照常
check("bazi-shichen-unknown", () => {
  const r = baz(2000, 1, 1, "12:00", true, "北京");
  if (!r.ok) return JSON.stringify(r);
  const t = JSON.stringify(r.result);
  if (r.result.pillars.hour !== null) return "hour should be null";
  const miss = ["时辰未知", "时柱留空", "己卯年", "丙子月", "戊午日"].filter((s) => !t.includes(s));
  return miss.length === 0 ? null : "missing " + miss.join("|");
});

// 4. 错误样例：年份为空 → 请填写出生年份（由界面映射）
check("bazi-error", () => {
  const r = baz(null, 1, 1, "12:00", false, "北京");
  return !r.ok && r.error === "baziErrYear" ? null : JSON.stringify(r);
});

// 5. 早子时：2000-1-1 00:30 → 日柱不进位（戊午），时柱按当日日干=壬子（流派一）
check("bazi-early-zi", () => {
  const r = baz(2000, 1, 1, "00:30", false, "北京");
  if (!r.ok) return JSON.stringify(r);
  if (r.result.pillars.day.display !== "戊午日") return "day should be 戊午日, got " + r.result.pillars.day.display;
  return r.result.pillars.hour && r.result.pillars.hour.display === "壬子时" ? null : "hour wrong";
});

// 6. 真太阳时：乌鲁木齐 12:00 → 12:00 − 2h09.5m（经度）− 3.7m（均时差）≈ 09:47，时辰巳时（戊日巳时=丁巳）
check("bazi-true-solar", () => {
  const r = baz(2000, 1, 1, "12:00", false, "乌鲁木齐");
  if (!r.ok) return JSON.stringify(r);
  const okTime = /真太阳时 09:4[67]/.test(r.result.trueSolarText);
  const okHour = r.result.pillars.hour && r.result.pillars.hour.display === "丁巳时";
  return okTime && okHour ? null : "time=" + r.result.trueSolarText + " hour=" + (r.result.pillars.hour && r.result.pillars.hour.display);
});

// 7. 历史夏令时：1988-8-8 13:30 北京（夏令时）→ 钟表 12:30 → 午时（乙日午时=壬午）
check("bazi-dst", () => {
  const r = baz(1988, 8, 8, "13:30", false, "北京");
  if (!r.ok) return JSON.stringify(r);
  const okHour = r.result.pillars.hour && r.result.pillars.hour.display === "壬午时";
  const okNote = r.result.notes.join("|").includes("夏令时");
  return okHour && okNote ? null : "hour=" + (r.result.pillars.hour && r.result.pillars.hour.display) + " notes=" + r.result.notes.join("|");
});

// 8. 历法锚点：1988-8-8 14:00 → 日柱乙未（合婚样例修正依据）
check("anchor-1988-08-08", () => {
  const r = computeBazi({ year: 1988, month: 8, day: 8, time: "14:00", hourUnknown: false, place: "" }, { requirePlace: false });
  if (!r.ok) return JSON.stringify(r);
  return r.result.pillars.day.display === "乙未日" ? null : "got " + r.result.pillars.day.display;
});

// 9. 紫微基础样例：2000-1-1 12:00 → 农历11月 / 命宫·午 / 土五局 / 夫妻宫
check("ziwei-basic", () => {
  const r = computeZiwei(2000, 1, 1, "12:00");
  if (!r.ok) return JSON.stringify(r);
  const t = JSON.stringify(r.result);
  const miss = ["农历11月", "命宫·午", "土五局", "夫妻宫", "紫微"].filter((s) => !t.includes(s));
  return miss.length === 0 ? null : "missing " + miss.join("|");
});

// 10. 紫微晚子时：23:30 → 时辰序号 12，命宫与早子时同为子
check("ziwei-late-zi", () => {
  const late = computeZiwei(2000, 1, 1, "23:30");
  const early = computeZiwei(2000, 1, 1, "00:30");
  if (!late.ok || !early.ok) return JSON.stringify(late) + JSON.stringify(early);
  const same = late.result.soulPalaceBranch === early.result.soulPalaceBranch;
  const hasNote = late.result.notes.join("|").includes("晚子时");
  return same && hasNote ? null : "soul=" + late.result.soulPalaceBranch + "/" + early.result.soulPalaceBranch + " notes=" + late.result.notes.join("|");
});

// 11. 合婚基础样例（修正后 b-d=13）：戊午 × 庚子，午子相冲、土生金、年差12岁
check("hehun-wu-zi-chong", () => {
  const r = computeHehun(
    { year: 2000, month: 1, day: 1, time: "12:00" },
    { year: 1988, month: 8, day: 13, time: "14:00" }
  );
  if (!r.ok) return JSON.stringify(r);
  const t = JSON.stringify(r.result);
  const miss = ["戊午", "庚子", "两人年差12岁", "午子相冲", "土生金"].filter((s) => !t.includes(s));
  return miss.length === 0 ? null : "missing " + miss.join("|");
});

// 12. 合婚错误样例：甲方年份为空 → 请填写出生年份
check("hehun-error", () => {
  const r = computeHehun({ year: null, month: 1, day: 1, time: "12:00" }, { year: 1988, month: 8, day: 13, time: "14:00" });
  return !r.ok && r.error === "baziErrYear" ? null : JSON.stringify(r);
});

// 13. 十神抽查：戊日主见庚=食神、见癸=正财、见乙=正官、见丙=偏印
check("ten-god-spot", () => {
  const r = computeBazi({ year: 2000, month: 1, day: 1, time: "12:00", hourUnknown: false, place: "" }, { requirePlace: false });
  if (!r.ok) return JSON.stringify(r);
  const gods = [r.result.pillars.year.shiShen, r.result.pillars.month.shiShen, r.result.pillars.hour && r.result.pillars.hour.shiShen].join(",");
  // 己(劫财) 丙(偏印) 戊(比肩，时干与日主同为戊)
  return gods === "劫财,偏印,比肩" ? null : "gods=" + gods;
});

console.log("");
console.log("RESULT", passed, "passed,", failed, "failed");
process.exit(failed === 0 ? 0 : 1);
