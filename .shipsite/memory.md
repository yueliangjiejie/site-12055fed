# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-11-28 · 本站先行免费上线：任何页面/组件不放结账控件（data-shipsite-checkout）；定价页会员卡用「即将开通」占位（.plan-soon），免费档按钮照常可用。支付与登录后开。 — why: free_first_entry_points 构建规则：免费使用无需账号；支付接入前出现结账控件会挡发布。 (from run_5e2176ca-95f)

## Open issues
- 2026-11-28 · hehun 冻结样例 wu-zi-chong 的期望（庚子/午子相冲/土生金/12岁）对应乙（对方）1988-08-13，不是样例里填的 08-08；已提出修正案 b-d=13。不要为迁就样例去改引擎。 — why: 1988-08-08 真日柱是乙未、08-13 才是庚子，用 JDN 公式对锚点核算过（1949-10-01=甲子、2000-01-01=戊午 均吻合）；lib/bazi.ts（lunar-typescript）输出与真历一致，引擎没错，错的是样例日期。 (from run_5e2176ca-95f)

## Lessons
- 2026-11-28 · SiteHeader（components/site/SiteChrome.tsx）必须自己调 usePathname 并接受可选 currentPath，页面侧不传 path —— site_chrome_contract 平台规则，改头部时别把这两条改回去。 — why: 平台规定 aria-current 不依赖每个页面传参；违反时构建检查每轮都会点名并挡发布。 (from run_5e2176ca-95f)
