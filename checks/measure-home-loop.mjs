// 首屏闭环测量：1440x900 下输入→开始→结果（含调整控件/下载）必须在一屏内；
// 390 宽下首个动作必须落在上半屏，结果起点在首屏内；横竖都不许横向溢出。
// 本地无 SHIPSITE_URL 时自己起一个 dist/ 静态服务。
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";

const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".txt": "text/plain", ".webp": "image/webp" };
let base = process.env.SHIPSITE_URL ?? "";
let server;
if (!base) {
  const root = join(process.cwd(), "dist");
  server = createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    try {
      const body = await readFile(join(root, p));
      res.writeHead(200, { "content-type": MIME[extname(p)] ?? "application/octet-stream" }).end(body);
    } catch {
      res.writeHead(404).end("no");
    }
  });
  await new Promise((r) => server.listen(4173, r));
  base = "http://localhost:4173";
}
console.log("MEAS target", base);

const fails = [];
const line = (name, ok, value, unit, detail = "") => {
  console.log(`MEASURE {"name":"${name}","ok":${ok},"value":${value},"unit":"${unit}","detail":"${detail}"}`);
  if (!ok) fails.push(name);
};
const rect = async (el) => {
  if (!el) return null;
  return await el.evaluate((e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; });
};

async function fillAndRun(page, capability, values, resultSel) {
  await page.evaluate(([cap, vals]) => {
    const scope = document.querySelector(`[data-capability='${cap}']`);
    const form = scope.querySelector("form") ?? scope;
    const set = (el, v) => {
      const proto = el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    };
    [...form.querySelectorAll("input[type='number']")].forEach((el, i) => set(el, String(vals.numbers[i])));
    // 时辰输入是 type="text"、data-tool-input 以 "-t" 结尾；出生地以 "-p" 结尾。
    [...form.querySelectorAll("input[data-tool-input$='-t']")].forEach((el, i) => set(el, vals.times[i]));
    if (vals.place) {
      const p = form.querySelector("input[data-tool-input$='-p']");
      if (p) set(p, vals.place);
    }
  }, [capability, values]);
  await page.click(`[data-capability='${capability}'] form button[type='submit'], [data-capability='${capability}'] form button`);
  await page.waitForSelector(resultSel, { timeout: 8000 });
  await page.waitForTimeout(350);
}

const browser = await chromium.launch();
const errors = [];

// ---------- desktop 1440x900 ----------
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", (e) => errors.push("pageerror " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console " + m.text()); });
  await page.goto(base + "/", { waitUntil: "networkidle" });
  const docW = await page.evaluate(() => document.documentElement.scrollWidth);
  line("desktop-1440 doc width", docW <= 1440, docW, "px");

  const band = await rect(await page.$(".band"));
  const card = await rect(await page.$(".tool-card"));
  const tab = await rect(await page.$(".mode-tab"));
  console.log("DEBUG band bottom", Math.round(band.bottom), "card top", Math.round(card.top), "tab top", Math.round(tab.top));

  // 例盘一键载入
  await page.click(".example-load");
  await page.waitForSelector("[data-capability='bazi-paipan'] .result-enter", { timeout: 8000 });
  await page.waitForTimeout(300);
  const exTiles = await page.$eval("[data-capability='bazi-paipan'] .result-enter", (el) => el.textContent);
  line("example one-press loads bazi", exTiles.includes("戊午"), 1, "bool", "2000-1-1 午时 → 日柱应含 戊午");

  // 清空输入：直接重填
  await fillAndRun(page, "bazi-paipan", { numbers: [1988, 8, 8], times: ["13:30"], place: "北京" }, ".result-enter--bazi");
  await page.waitForTimeout(250);
  const r1 = await rect(await page.$("[data-capability='bazi-paipan'] .result-enter"));
  const tiles = await page.$eval("[data-capability='bazi-paipan'] .result-enter", (el) => el.textContent);
  line("bazi run day pillar", tiles.includes("乙未"), 1, "bool", "1988-8-8 应为 乙未日");
  line("bazi loop fits 1440x900", r1.bottom <= 900, Math.round(r1.bottom), "px", "≤900");
  const btn = await rect(await page.$("[data-capability='bazi-paipan'] form button[type='submit'], [data-capability='bazi-paipan'] form button"));
  console.log("DEBUG bazi button bottom", Math.round(btn.bottom), "result bottom", Math.round(r1.bottom));
  await page.screenshot({ path: "shots/home-bazi-run.jpg", type: "jpeg", quality: 70 });

  await page.click(".mode-tab:has-text('紫微斗数')");
  await fillAndRun(page, "ziwei-paipan", { numbers: [1990, 5, 5], times: ["10:00"] }, "[data-capability='ziwei-paipan'] .result-enter");
  await page.waitForTimeout(250);
  const r2 = await rect(await page.$("[data-capability='ziwei-paipan'] .result-enter"));
  line("ziwei loop fits 1440x900", r2.bottom <= 900, Math.round(r2.bottom), "px", "≤900");
  await page.screenshot({ path: "shots/home-ziwei-run.jpg", type: "jpeg", quality: 70 });

  await page.click(".mode-tab:has-text('八字合婚')");
  await fillAndRun(page, "hehun-paipan", { numbers: [1965, 3, 6, 1988, 8, 13], times: ["14:00", "10:30"] }, ".result-enter--hehun");
  await page.waitForTimeout(250);
  const r3 = await rect(await page.$("[data-capability='hehun-paipan'] .result-enter--hehun"));
  line("hehun loop fits 1440x900", r3.bottom <= 900, Math.round(r3.bottom), "px", "≤900");
  await page.screenshot({ path: "shots/home-hehun-run.jpg", type: "jpeg", quality: 70 });

  // 未运行状态重截首屏
  const fresh = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await fresh.goto(base + "/", { waitUntil: "networkidle" });
  await fresh.screenshot({ path: "shots/home-1440.jpg", type: "jpeg", quality: 70 });
  await fresh.close();
  await page.close();
}

// ---------- phone 390x844 ----------
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.on("pageerror", (e) => errors.push("phone pageerror " + e.message));
  await page.goto(base + "/", { waitUntil: "networkidle" });
  const docW = await page.evaluate(() => document.documentElement.scrollWidth);
  line("phone-390 doc width", docW <= 390, docW, "px");
  const tab = await rect(await page.$(".mode-tab"));
  line("phone first action in upper half", tab.top <= 422, Math.round(tab.top), "px", "≤422");
  console.log("DEBUG phone tab top", Math.round(tab.top));
  await page.screenshot({ path: "shots/home-390.jpg", type: "jpeg", quality: 70 });
  await fillAndRun(page, "bazi-paipan", { numbers: [1988, 8, 8], times: ["13:30"], place: "北京" }, "[data-capability='bazi-paipan'] .result-enter");
  const res = await rect(await page.$("[data-capability='bazi-paipan'] .result-enter"));
  const btnP = await rect(await page.$("[data-capability='bazi-paipan'] form button"));
  line("phone result starts on first screen", res.top <= 844, Math.round(res.top), "px", "≤844");
  console.log("DEBUG phone button bottom", Math.round(btnP.bottom), "result top", Math.round(res.top));
  await page.screenshot({ path: "shots/home-390-run.jpg", type: "jpeg", quality: 70 });
  await page.close();
}

await browser.close();
if (server) server.close();
if (errors.length) console.log("PAGE_ERRORS", JSON.stringify(errors.slice(0, 6)));
console.log(fails.length ? "MEASURE_HOME_FAIL " + fails.join(",") : "MEASURE_HOME_OK");
process.exit(fails.length ? 1 : 0);
