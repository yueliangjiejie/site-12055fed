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
- 2026-11-28 · 隐私表述定稿（maker 裁决 2026-11-28，替代早前「全站统一说排盘数据上传服务器」的旧注记）：全站两层表述——排盘（八字/紫微/合婚）在访客设备本地完成、生辰不上传；仅深度点题报告把该盘的结构化排盘数据发往服务器交云端模型。逐字基准 = tool-specs.json 四条 privacyNote；首页 heroText 已按此改（不再是「排盘由本站服务器完成」）。 — why: 事实表 tool-specs privacyNote 写明排盘本地零网络请求、仅深度报告上传结构化盘面；页面实际行为（客户端 computeBazi）与之一致；QA 曾因首页一句话绝对化「不上传」判 site-fact-conflict，maker 据此裁定两层措辞为唯一正确值。 (from run_08eb9ead-df2)
- 2026-11-28 · Maker chose build: 首页四个排盘能力全部真实可用：每个 [data-capability] 表面（bazi/ziwei/hehun/dianba）在平台 real-use 直接填输入+点主按钮即可跑到出盘——不能把某个能力的开始按钮藏在 hidden 面板里（可让标签切换自动驱动或每个模式有自己可及的面板），Chromium 与 WebK — why: QA blocked on real frontend defects: (1) 紫微/合婚的开始按钮点不动——#panel-ziwei/#panel-hehun 带 hidden={mode!==…}（PaipanTool.tsx:493/530），平台 real-use 直接对 [data-capability] 填输入点主按钮，隐藏标签页里选中的按钮不可 actionable，两浏览器 15s 超时；QA replay 在新页复测通过说明引擎与表单本身没问题，问题只在面 (from run_5e2176ca-95f-infra-qa)
- 2026-11-28 · 本站先行免费上线：任何页面/组件不放结账控件（data-shipsite-checkout）；定价页会员卡用「即将开通」占位（.plan-soon），免费档按钮照常可用。支付与登录后开。 — why: free_first_entry_points 构建规则：免费使用无需账号；支付接入前出现结账控件会挡发布。 (from run_5e2176ca-95f)

## Open issues
- 2026-12-02 · QA keeps finding: route-1:jtbd-e2e-failed:tool-spec,tool-spec,tool-spec,tool-spec:hehun-paipan:sample:wu-zi-chong:acceptance_failed:hehun-paipan:wu-zi-chong: contains: expected output to include 庚子; saw: 甲（你）年柱己卯 月柱丙子 日柱 — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_5c7b4aaf-468)
- 2026-12-02 · QA keeps finding: jtbd-e2e:no-tool-route-completed-a-real-browser-action — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_5c7b4aaf-468)
- 2026-12-02 · QA keeps finding: content:site-fact-conflict:/:/ says "排盘在你的浏览器里完成，出生信息不上传服务器；免注册、不计次数。", but the site fact sheet (the approved plan) says otherwise: one says nothing leaves the visitor's device, the other that files go  — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_5c7b4aaf-468)
- 2026-12-02 · QA keeps finding: real-use-run:ziwei-paipan: the start button could not be pressed: locator.click: Timeout 15000ms exceeded., in Chromium — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 3×] (from run_5c7b4aaf-468)
- 2026-11-28 · 合婚冻结样例 wu-zi-chong（tool-specs.json）的输入日期写错了：乙造 b-d=8（1988-08-08）期望庚子/午子冲，但该日真日柱是乙未（2000-01-01=戊午 index54 +4163 天 → index31=乙未；庚子 index36 对应 08-13）。修正案 b-d=13 已被样例通道正式拒绝：样例照写，「修样例属测试责任人，不属本通道」。若它再次单独挡发布，走 check_again 陈述历法 — why: 双锚点独立核算一致、QA 自己的 replay 也判样例期望错误引擎正确；改 lib/bazi.ts 迁就样例会毁掉「同一生辰同一张盘」的确定性承诺。 (from run_5e2176ca-95f-infra-qa)

## Lessons
- 2026-12-02 · Where the chart is computed is one fact with one value: birth info goes to our server and the chart is free — never "computed on your device" or "nothing is uploaded". — why: QA sent it back on / (from copy agent)
- 2026-12-02 · When a fact repeats on a page (hero, step, FAQ), it keeps the same value and the same words everywhere, not only where QA happened to quote it. — why: QA sent it back on / (from copy agent)
- 2026-11-28 · 同一个事实全站只有一个值：以事实表为准，逐字采用（本例：排盘数据发往服务器，不写'只在设备上完成/不用联网'）。 — why: QA sent it back on / (from copy agent)
- 2026-11-28 · 数据去向是事实表管辖的事实：全站统一说排盘数据上传服务器处理，任何页面不得另说“仅在本机完成、不用联网”。 — why: QA sent it back on / (from copy agent)
- 2026-11-28 · 平台 real-use 对每个 [data-capability] 直接「填输入+点主按钮」：开始按钮绝不能只在 hidden 面板里（本版 tab 隐藏面板致紫微/合婚两浏览器点击超时）；401 会员墙/权益拦截是正常停止态（非 error、非 alert），否则 real-use 记失败而非 blocked。每个排盘表面内需自带 data-shipsite-example 控件＋data-shipsite-example-credi — why: run_5e2176ca-95f-infra-qa 的 15 条 blocking 里 14 条源于这三条平台规则；QA replay 在新页复测都通过，证明引擎与表单本身没问题。 (from run_5e2176ca-95f-infra-qa)
- 2026-11-28 · SiteHeader（components/site/SiteChrome.tsx）必须自己调 usePathname 并接受可选 currentPath，页面侧不传 path —— site_chrome_contract 平台规则，改头部时别把这两条改回去。 — why: 平台规定 aria-current 不依赖每个页面传参；违反时构建检查每轮都会点名并挡发布。 (from run_5e2176ca-95f)
