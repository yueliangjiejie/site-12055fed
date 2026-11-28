// POST /api/report/generate：云端点题报告。合同顺序：401 未登录 → 503 api_key_missing
// → 403 非会员 → 429 次数用尽 → 生成并扣一次。模型走 Google Gemini（合同指定），
// 提示词从盘面 JSON 组装，不做任何模拟输出。
import { json, readJson, readSession, reportsRemaining, consumeReport } from "./util.mjs";

const TOPICS = ["合婚", "复合", "子女缘", "流年", "财运"];
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent";

export async function handleReport(request, env, path) {
  if (path !== "/api/report/generate" || request.method !== "POST") {
    return json({ error: "not_found" }, 404);
  }
  const { user, tier } = await readSession(env, request);
  if (!user) return json({ error: "login_required" }, 401);
  if (!env.LLM_API_KEY) return json({ error: "api_key_missing" }, 503);
  if (tier !== "member") return json({ error: "member_required" }, 403);

  const body = await readJson(request);
  const topic = typeof body?.topic === "string" ? body.topic : "";
  if (!TOPICS.includes(topic)) return json({ error: "bad_topic" }, 400);
  const payload = {
    topic,
    bazi: body?.bazi ?? null,
    ziwei: body?.ziwei ?? null,
    hehun: body?.hehun ?? null,
  };
  if (!payload.bazi && !payload.ziwei && !payload.hehun) return json({ error: "missing_chart" }, 400);

  const remaining = await reportsRemaining(env, user);
  if (remaining <= 0) return json({ error: "quota_exhausted", reports_remaining: 0 }, 429);

  const prompt = buildPrompt(payload, user.email);
  let text;
  try {
    const res = await fetch(`${GEMINI_URL}?key=${encodeURIComponent(env.LLM_API_KEY)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 2048 },
      }),
    });
    if (!res.ok) return json({ error: "llm_error" }, 502);
    const data = await res.json();
    text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ?? "";
  } catch {
    return json({ error: "llm_error" }, 502);
  }
  if (!text) return json({ error: "llm_error" }, 502);

  await consumeReport(env, user);
  const left = await reportsRemaining(env, user);
  return json({ report_md: text, reports_remaining: left });
}

function buildPrompt(payload) {
  const chartJson = JSON.stringify(payload, null, 2);
  return [
    "你是一位严谨的中文命理顾问。下面是一张八字/紫微排盘的客观数据（天干地支、宫位、星曜都由历法规则计算得出）。",
    "请围绕来客选择的题目写一份 800-1200 字的中文报告：先概括盘面与题目的关系，再分 3-5 个小节展开，最后给 2-3 条可行建议。",
    "只用盘面数据里出现的信息做推断，不编造盘里没有的神煞或星曜；语言平实、尊重来访者，不给绝对化的吉凶断语，不涉及医疗、投资、法律建议。",
    "输出使用 Markdown，可用二级标题与列表。",
    "",
    `题目：${payload.topic}`,
    "",
    "盘面数据：",
    chartJson,
  ].join("\n");
}
