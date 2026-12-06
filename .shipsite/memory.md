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
- 2026-12-06 · Maker chose build: 点题报告流程的真实收尾是可下载的 PDF 文件，两引擎都过 real-use-download：1) 免费题目（合婚/复合/子女缘/流年，lib/dianba-report.ts 本地引擎出的报告）在报告渲染完成（data-state="success"、.report-body 在）后，给出一个真实可点的下载控件，点 — why: QA 两引擎同判一处真实缺陷：点题报告跑完却只描述「PDF」而从不提供下载，D04/D14 的「可下载 PDF」是计划与身份的核心付费承诺，属于前端流程收尾缺失，不是计划错、不是密钥缺失（免费题目走本地引擎，不依赖 LLM_API_KEY）。同时差异化核查判 diff-1 题目目录缺失，归 build。diff-2 的「按题标价、字数写清」表述已被定价合同（一价会员、不标字数）取代，不照做；diff-3 是文案裁决，留待后续轮次。 (from run_d3100b67-be7-infra-qa)
- 2026-12-06 · 点题报告的成功态必须以真实 PDF 文件下载收尾：免费题目在浏览器本地把报告文本转成 application/pdf Blob 下载（内嵌中文字体子集，零网络请求），不允许只写「PDF」字样而无文件落盘，也不用 window.print 代替；财运会员通道维持「尚未接通」停止态，不受此修复影响。五题目录按「一个烦恼一份报告」补齐并从首屏点题路径可达，只挂唯一会员价 $8.9/月含 60 次，不按题标价、不标字数。 — why: QA run_d3100b67-be7 两引擎同判 real-use-download:dianba-report:pdf 阻塞（报告描述为 PDF 却无下载），D04/D14 冻结验收要求输出可下载为有效文件；定价合同 mon/1.2 定一价会员，不按题标价。 (from run_d3100b67-be7-infra-qa)
- 2026-12-06 · 点题报告的免费题目（合婚/复合/子女缘/流年）必须在浏览器本地出真实逐段报告：lib/dianba-report.ts 用确定性规则句库从真实排盘数据生成（同盘同题同年同报告，零网络请求）；只有财运题走 /api/report/generate 的会员通道（未登录 401）。别把免费题目重新接回服务端会员墙——QA 的 dianba-report 验收样例（hehun-report 等）期望免费题目 state success 且输出含 — why: B2/jtbd-e2e 连续多轮阻塞的根因就是免费题目撞上会员墙；本地报告引擎是已验证的修法（run_qa_checks real_use+tools 通过），下一轮别再改回去。 (from run_d3100b67-be7)
- 2026-12-02 · 三个示例盘都是本站用同一套历法代码自算的例盘，不是第三方素材：署名固定写「例盘（本站用同一套历法代码算出的示例）：出生信息 · 以 CC0 1.0 公有领域贡献，可商用、可改编」并带 CC0 链接；合婚例盘的乙造用 1988-08-13 未时（真日柱庚子），不要写回 08-08。 — why: D17/real-use-example 只认 CC0、CC BY 或公有领域字样；本页自算数据可以合法按 CC0 贡献。合婚冻结样例的 08-08 与庚子矛盾（该日真日柱乙未）已由样例通道说明不属本站可修，别再让构建去迁就它。 (from run_e4447aa8-4cb-infra-qa)
- 2026-12-02 · 定价只有一个会员价：$8.9/月含 60 次云端点题解读、新客首月 $4.9（次月起 $8.9）。题目目录每个条目只挂这个会员价；不按题标价、不承诺报告字数，付费生成的等待只按 plan 说「进度条 + 分钟级预估」。 — why: 定价合同 mon/1.2 裁决「一价会员替代按份多价」，teardown 行写明不标字数；策略不同点清单里的「按题标价、字数写清」已被合同取代，构建阶段不得自行发挥成按份价或字数承诺。 (from run_e4447aa8-4cb-infra-qa)
- 2026-11-28 · 隐私表述定稿（maker 裁决 2026-11-28，替代早前「全站统一说排盘数据上传服务器」的旧注记）：全站两层表述——排盘（八字/紫微/合婚）在访客设备本地完成、生辰不上传；仅深度点题报告把该盘的结构化排盘数据发往服务器交云端模型。逐字基准 = tool-specs.json 四条 privacyNote；首页 heroText 已按此改（不再是「排盘由本站服务器完成」）。 — why: 事实表 tool-specs privacyNote 写明排盘本地零网络请求、仅深度报告上传结构化盘面；页面实际行为（客户端 computeBazi）与之一致；QA 曾因首页一句话绝对化「不上传」判 site-fact-conflict，maker 据此裁定两层措辞为唯一正确值。 (from run_08eb9ead-df2)
- 2026-11-28 · Maker chose build: 首页四个排盘能力全部真实可用：每个 [data-capability] 表面（bazi/ziwei/hehun/dianba）在平台 real-use 直接填输入+点主按钮即可跑到出盘——不能把某个能力的开始按钮藏在 hidden 面板里（可让标签切换自动驱动或每个模式有自己可及的面板），Chromium 与 WebK — why: QA blocked on real frontend defects: (1) 紫微/合婚的开始按钮点不动——#panel-ziwei/#panel-hehun 带 hidden={mode!==…}（PaipanTool.tsx:493/530），平台 real-use 直接对 [data-capability] 填输入点主按钮，隐藏标签页里选中的按钮不可 actionable，两浏览器 15s 超时；QA replay 在新页复测通过说明引擎与表单本身没问题，问题只在面 (from run_5e2176ca-95f-infra-qa)
- 2026-11-28 · 本站先行免费上线：任何页面/组件不放结账控件（data-shipsite-checkout）；定价页会员卡用「即将开通」占位（.plan-soon），免费档按钮照常可用。支付与登录后开。 — why: free_first_entry_points 构建规则：免费使用无需账号；支付接入前出现结账控件会挡发布。 (from run_5e2176ca-95f)

## Open issues
- 2026-12-06 · QA keeps finding: route-1:jtbd-e2e-failed:tool-spec,tool-spec,tool-spec,tool-spec:hehun-paipan:sample:wu-zi-chong:acceptance_failed:hehun-paipan:wu-zi-chong: contains: expected output to include 庚子; saw: 甲（你）年柱己卯 月柱丙子 日柱 — why: it blocked 5 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 5×] (from run_87b2daad-1dd-infra-qa)
- 2026-12-06 · QA keeps finding [owner-request.orq-rvgj3pel8j]: owner-request:route-1: Owner request [orq_rvgj3pel8j] (section-repeat): the owner asked for this and it is not met yet — 1440px the same claim in other words appears 4 tim — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_87b2daad-1dd-infra-qa)
- 2026-12-02 · 点题报告要真的出报告，只能等站长加 LLM_API_KEY（以及登录用的 GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET）。在那之前站点只许答「报告生成服务尚未接通」，并且主按钮每次退出都必须把 data-state 写成 success 或 error，绝不留 idle；拦截面板给「登录」与「看会员方案」两条路，不用 role=alert。 — why: check_site_setup 报 LLM_BASE_URL/LLM_MODEL 未设置，owner_waits 列出这些键；QA 连续判 error 态与 idle 态两种失败，说明它要的是动作终止而不是挂在中间；done-criteria D12 允许密钥未加时答「尚未接通」。 (from run_e4447aa8-4cb-infra-qa)
- 2026-12-02 · QA keeps finding: jtbd-e2e:no-tool-route-completed-a-real-browser-action — why: it blocked 3 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 3×] (from run_e4447aa8-4cb-infra-qa)
- 2026-12-02 · QA keeps finding: real-use-run:dianba-report: the tool showed its error state 0.6 s after the start with its inputs ("生成深度报告需要登录会员账号。没有会员？看会员方案。"), in Chromium — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_e4447aa8-4cb-infra-qa)
- 2026-11-28 · 合婚冻结样例 wu-zi-chong（tool-specs.json）的输入日期写错了：乙造 b-d=8（1988-08-08）期望庚子/午子冲，但该日真日柱是乙未（2000-01-01=戊午 index54 +4163 天 → index31=乙未；庚子 index36 对应 08-13）。修正案 b-d=13 已被样例通道正式拒绝：样例照写，「修样例属测试责任人，不属本通道」。若它再次单独挡发布，走 check_again 陈述历法 — why: 双锚点独立核算一致、QA 自己的 replay 也判样例期望错误引擎正确；改 lib/bazi.ts 迁就样例会毁掉「同一生辰同一张盘」的确定性承诺。 (from run_5e2176ca-95f-infra-qa)

## Lessons
- 2026-12-06 · Authored code may never use dangerouslySetInnerHTML — the js_admission check refuses it (check 1 wasted). Inline scripts (e.g. the shipsite tracking snippet) are admitted only as plain <script> JSX children (how PageRend — why: run's build check failed on js_admission_violation:dangerous_html:app/not-found.tsx:83; re-attempting raw-HTML injection anywhere blocks the build check. (from run_0e6a1482-cd8)
- 2026-12-05 · checks/measure-home-loop.mjs 的输入映射：时间输入不是 input[type=time]，是 type=text 且 data-tool-input 以 -t 结尾；工具里没有出生地字段，把「北京」填进第一个文本框等于填坏时间。手机首屏断言要求结果顶边 res.top ≤ 844，不能用 min(res.top, btn.bottom) 放松。 — why: 自检曾把出生地字符串写进时间输入框，排盘带着非法时间跑、断言靠残留结果碰运气通过；手机断言比名字松，结果整体在首屏外也能过。 (from run_44697c9b-299)
- 2026-12-03 · The build check's tool-sample probe presses only client tools (build-check-tool-samples.mjs: playable = specs.filter(s => s.execution !== "server")), but it still validates every spec's acceptance; so a server tool such  — why: tool-spec-invalid:3 on dianba-report came from a lone expectedState:error sample asserting only non-empty; the validator (toolSpecAcceptanceOutcomeErrors) discards such a spec. Fixed by asserting the tool's real failure text 报告生成失败 (PaipanTool.tsx strings.dian (from run_ab5a8608-8c8)
- 2026-12-02 · The chart-privacy sentence lives in lib/site-config.json (capability privacyNote/instructions) and a lib/bazi.ts comment, not only content/*.json — a site-fact-conflict on a phrase no content file still has means grep li — why: Three rounds of content edits did not clear content:site-fact-conflict until the string was found and changed in site-config.json. (from run_2e08fde8-842)
- 2026-12-02 · The data-handling fact is global: if the plan says files go to a server, no page says they stay on the device. — why: QA sent it back on /zinv-yuan/, /fuhe/, /methodology/, /taisui/, /liunian/, /hehun/, /ziwei-paipan/ (from copy agent)
- 2026-12-02 · A fact repeated on several pages must use the approved wording each time, not a local-only paraphrase. — why: QA sent it back on /zinv-yuan/, /fuhe/, /methodology/, /taisui/, /liunian/, /hehun/, /ziwei-paipan/ (from copy agent)
- 2026-12-02 · A methodology page is still bound by the site's data-handling fact; it cannot exempt itself. — why: QA sent it back on /zinv-yuan/, /fuhe/, /methodology/, /taisui/, /liunian/, /hehun/, /ziwei-paipan/ (from copy agent)
- 2026-12-02 · A short hero line cannot drop the server step from the approved data flow. — why: QA sent it back on /zinv-yuan/, /fuhe/, /methodology/, /taisui/, /liunian/, /hehun/, /ziwei-paipan/ (from copy agent)
- 2026-12-02 · Free, unlimited or paid status never changes where the data goes. — why: QA sent it back on /zinv-yuan/, /fuhe/, /methodology/, /taisui/, /liunian/, /hehun/, /ziwei-paipan/ (from copy agent)
- 2026-12-02 · For a two-person reading, both sets of data follow the same server fact. — why: QA sent it back on /zinv-yuan/, /fuhe/, /methodology/, /taisui/, /liunian/, /hehun/, /ziwei-paipan/ (from copy agent)
- 2026-12-02 · 一页不能既说“生辰不上传、在设备上完成”又说“发到本站服务器”——同一件事只留一个说法，用事实清单里的那一句。 — why: QA sent it back on / (from copy agent)
- 2026-12-02 · 隐私事实按工具分开写：每个排盘表面逐字用 tool-specs.json 里该工具的 privacyNote（排盘本地、只有点题报告把结构化盘面发服务器），不要写一句跨工具的合并表述。site-fact-conflict 连挡 4 轮就是首页那句合并话造成的，修法是删掉合并句、四条分开引用。 — why: 事实表四条 privacyNote 各自只说自己那件事；QA 的 fact 检查读合并句时判它自相矛盾（说不上传又说上传），而早先「全站统一说上传服务器」的三条旧注记与批准的 plan 相反，已删除。 (from run_e4447aa8-4cb-infra-qa)
- 2026-12-02 · When a fact repeats on a page (hero, step, FAQ), it keeps the same value and the same words everywhere, not only where QA happened to quote it. — why: QA sent it back on / (from copy agent)
- 2026-11-28 · 平台 real-use 对每个 [data-capability] 直接「填输入+点主按钮」：开始按钮绝不能只在 hidden 面板里（本版 tab 隐藏面板致紫微/合婚两浏览器点击超时）；401 会员墙/权益拦截是正常停止态（非 error、非 alert），否则 real-use 记失败而非 blocked。每个排盘表面内需自带 data-shipsite-example 控件＋data-shipsite-example-credi — why: run_5e2176ca-95f-infra-qa 的 15 条 blocking 里 14 条源于这三条平台规则；QA replay 在新页复测都通过，证明引擎与表单本身没问题。 (from run_5e2176ca-95f-infra-qa)
- 2026-11-28 · SiteHeader（components/site/SiteChrome.tsx）必须自己调 usePathname 并接受可选 currentPath，页面侧不传 path —— site_chrome_contract 平台规则，改头部时别把这两条改回去。 — why: 平台规定 aria-current 不依赖每个页面传参；违反时构建检查每轮都会点名并挡发布。 (from run_5e2176ca-95f)
