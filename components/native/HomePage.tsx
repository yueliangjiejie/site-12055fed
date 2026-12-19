// 首页 —— 朱砂横幅（题图 + 例盘小样）+ 白色排盘卡（八字 / 紫微 / 合婚，
// PaipanTool 内含第四个工具「按烦恼点题」的服务器报告卡）+ 步骤 + 题目卡
// + 签筒宽幅 + 常见问答 + 页脚。例盘是构建期用本站同一套历法代码算出的真盘。
import type { ReactNode } from "react";
import {
  BRANCH_ELEMENT,
  GOD_NOTES,
  STEM_ELEMENT,
  WUXING_ORDER,
  computeBazi,
  tenGod,
  type BaziResult,
  type Wuxing,
} from "@/lib/bazi";
import { buildLocalReport } from "@/lib/dianba-report";
import ExampleLoadButton from "./ExampleLoadButton";
import { Solar } from "lunar-typescript";
import type { PageContent, PageSection } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import PaipanTool from "./PaipanTool";
import SigninNotice from "./SigninNotice";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/rich";

type PageProps = {
  content: PageContent;
  config: SiteConfig;
};

/** 例盘：竖排四柱小样，数据来自 computeBazi 的真实输出。 */
function ExamplePillars({ result, strings }: { result: BaziResult; strings: UiStrings }) {
  const pillars = [result.pillars.year, result.pillars.month, result.pillars.day, result.pillars.hour];
  const roles = [strings.pillarYear, strings.pillarMonth, strings.pillarDay, strings.pillarHour];
  return (
    <div className="example-pillars">
      {pillars.map((pillar, index) =>
        pillar ? (
          <div className="example-pillar" key={roles[index] ?? index}>
            <span className="example-role">{roles[index]}</span>
            <b className="example-gan">{pillar.gan}</b>
            <b className="example-zhi">{pillar.zhi}</b>
          </div>
        ) : null,
      )}
    </div>
  );
}

export default function HomePage({ content, config }: PageProps) {
  const strings = uiStringsFor(config.language ?? "zh");
  const example = computeBazi({ year: 2000, month: 1, day: 1, time: "12:00", hourUnknown: false, place: "北京" });
  const how = content.sections?.[0];
  const topics = content.sections?.[1];
  const g = (id: string) => (content.sections ?? []).find((s) => s.id === id);
  const gWuxing = g("wuxing-count");
  const gShishen = g("shishen-map");
  const gHourUnknown = g("hour-unknown");
  const gTrueSolar = g("true-solar");
  const gLeapDst = g("leap-dst");
  const gReports = g("reports-compare");

  // 讲解段例盘：与本页排盘工具同一套 computeBazi 在构建期算出，保证文中每条规则都对得回盘面。
  const tsExample = computeBazi({ year: 2000, month: 1, day: 1, time: "11:10", hourUnknown: false, place: "北京" });
  const naiveTs = naivePillars(2000, 1, 1, "11:10");
  const knownExample = computeBazi({ year: 1990, month: 6, day: 15, time: "12:00", hourUnknown: false, place: "北京" });
  const unknownExample = computeBazi({ year: 1990, month: 6, day: 15, time: "12:00", hourUnknown: true, place: "北京" });
  const leapExample = computeBazi({ year: 2004, month: 3, day: 25, time: "12:00", hourUnknown: false, place: "北京" });
  const knownNotes = knownExample.ok ? knownExample.result.notes : [];
const freeSample = example.ok ? buildLocalReport("合婚", example.result, null) : null;
  const loadDetail = (y: number, m: number, d: number, t: string, u: boolean) => ({
    y: String(y), m: String(m), d: String(d), t, u: u ? "yes" : "no", p: "北京",
  });
  const gz = (r: { gan: string; zhi: string } | null) => (r ? `${r.gan}${r.zhi}` : "—");
  const stepsFigure = example.ok ? (
    <figure className="steps-example">
      <ExamplePillars result={example.result} strings={strings} />
      <figcaption>
        例盘：2000 年 1 月 1 日 12 时生人（北京）。你的盘按下面同样的三步算出，边填边出四柱。
      </figcaption>
    </figure>
  ) : null;
  const exampleFigure = (
    <figure className="example-figure">
      {example.ok ? <ExamplePillars result={example.result} strings={strings} /> : null}
      <figcaption>
        例盘样张（手机）：与上面示例同一张盘的窄屏排布——年、月、日、时四柱自上而下排开，长按或截图即可留存对照。
      </figcaption>
    </figure>
  );

  return (
    <>
      <div className="band">
        <SiteHeader config={config} strings={strings} />
        <SigninNotice language={config.language} />
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>{content.h1}</h1>
          </div>
        </div>
      </div>
      <main id="main" className="page-ground">
        <PaipanTool
          middleHead={
            <>
              <div className="container">
                <p className="section-body"><RichText text={content.heroText} /></p>
              </div>
              {how ? <HowSection section={how} example={stepsFigure} /> : null}
              {topics ? <TopicsSection section={topics} /> : null}
            </>
          }
          phoneExample={<div className="only-phone">{exampleFigure}</div>}
          strings={strings}
        />
        {content.ctas?.length ? (
          <section className="container tool-follow-section" aria-label="更多排盘页面">
            <div className="hero-actions tool-follow-links">
              {content.ctas.map((cta) => (
                <a className="quiet-link" key={cta.href} href={cta.href}>
                  {cta.label}
                </a>
              ))}
            </div>
          </section>
        ) : null}
        <section className="container updated-section">
          <p className="updated-line" data-shipsite-updated>
            {strings.lastUpdated}：<time dateTime={new Date().toISOString().slice(0, 10)}>
              {new Date().toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Shanghai" })}
            </time>
          </p>
        </section>
        {gWuxing && example.ok ? (
          <GuideSection section={gWuxing}>
            <div className="table-scroll" role="region" aria-label="例盘八字逐字归五行" tabIndex={0}>
              <table className="mini-table compare-table">
                <caption>例盘（2000 年 1 月 1 日 12 时，北京）八个字逐字归类：{example.result.fiveElementsText}。</caption>
                <tbody>
                  {(["year", "month", "day", "hour"] as const).map((role) => {
                    const p = example.result.pillars[role];
                    return p ? (
                      <tr key={role}>
                        <th scope="row">{p.label}</th>
                        <td>天干 {p.gan}（{STEM_ELEMENT[p.gan]}）</td>
                        <td>地支 {p.zhi}（{BRANCH_ELEMENT[p.zhi]}）</td>
                      </tr>
                    ) : null;
                  })}
                </tbody>
              </table>
            </div>
            <ExampleLoadButton detail={loadDetail(2000, 1, 1, "12:00", false)} caption="一键载入例盘，在排盘工具里核对五行分布">
              把例盘载入排盘工具
            </ExampleLoadButton>
          </GuideSection>
        ) : null}
        {gShishen && example.ok ? (
          <GuideSection section={gShishen}>
            <div className="table-scroll" role="region" aria-label="例盘十神标注" tabIndex={0}>
              <table className="mini-table compare-table">
                <caption>例盘日主是 {example.result.dayMaster}（{STEM_ELEMENT[example.result.dayMaster]}）：三个其余天干的十神逐一配出，复算与排盘工具的标注一致（阴阳相同为偏、不同为正）。</caption>
                <tbody>
                  {(["year", "month", "hour"] as const).map((role) => {
                    const p = example.result.pillars[role];
                    if (!p || !p.shiShen) return null;
                    return (
                      <tr key={role}>
                        <th scope="row">{p.label}</th>
                        <td>天干 {p.gan}（{STEM_ELEMENT[p.gan]}）</td>
                        <td>十神：{p.shiShen}（复算 {tenGod(example.result.dayMaster, p.gan)}）</td>
                        <td>{GOD_NOTES[p.shiShen] ?? ""}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <ExampleLoadButton detail={loadDetail(2000, 1, 1, "12:00", false)} caption="一键载入例盘，对照工具给出的十神标注">
              把例盘载入排盘工具
            </ExampleLoadButton>
          </GuideSection>
        ) : null}
        {gHourUnknown && unknownExample.ok && knownExample.ok ? (
          <GuideSection section={gHourUnknown}>
            <div className="table-scroll" role="region" aria-label="时辰未知前后对照" tabIndex={0}>
              <table className="mini-table compare-table">
                <caption>同一张盘（1990 年 6 月 15 日，北京）：「时辰未知」与「补填 12 时」对照。</caption>
                <tbody>
                  <tr>
                    <th scope="row">年·月·日柱</th>
                    <td colSpan={2}>{gz(knownExample.result.pillars.year)} {gz(knownExample.result.pillars.month)} {gz(knownExample.result.pillars.day)}（两栏相同）</td>
                  </tr>
                  <tr>
                    <th scope="row">时柱</th>
                    <td>未知：留空</td>
                    <td>{gz(knownExample.result.pillars.hour)}（十神 {knownExample.result.pillars.hour?.shiShen ?? "—"}）</td>
                  </tr>
                  <tr>
                    <th scope="row">五行分布</th>
                    <td>{unknownExample.result.fiveElementsText}</td>
                    <td>{knownExample.result.fiveElementsText}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ExampleLoadButton detail={loadDetail(1990, 6, 15, "", true)} caption="一键载入「时辰未知」的同一张盘">
              载入时辰未知的例盘
            </ExampleLoadButton>
          </GuideSection>
        ) : null}
        {gTrueSolar && tsExample.ok ? (
          <GuideSection section={gTrueSolar}>
            <div className="table-scroll" role="region" aria-label="真太阳时校正前后对照" tabIndex={0}>
              <table className="mini-table compare-table">
                <caption>2000 年 1 月 1 日 11 时 10 分（北京）：{tsExample.result.trueSolarText}。</caption>
                <tbody>
                  <tr>
                    <th scope="row">校正前（钟表直读）</th>
                    <td>{naiveTs.join(" ")}</td>
                  </tr>
                  <tr>
                    <th scope="row">校正后（真太阳时）</th>
                    <td>{gz(tsExample.result.pillars.year)} {gz(tsExample.result.pillars.month)} {gz(tsExample.result.pillars.day)} {gz(tsExample.result.pillars.hour)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ExampleLoadButton detail={loadDetail(2000, 1, 1, "11:10", false)} caption="一键载入，看工具把钟表午时校正成巳时">
              载入校正前后的例盘
            </ExampleLoadButton>
          </GuideSection>
        ) : null}
        {gLeapDst && leapExample.ok ? (
          <GuideSection section={gLeapDst}>
            <div className="table-scroll" role="region" aria-label="闰月与夏令时例盘" tabIndex={0}>
              <table className="mini-table compare-table">
                <caption>闰月照闰月排，农历原文回显在盘面；夏令时段出生先减 1 小时再做真太阳时校正。</caption>
                <tbody>
                  <tr>
                    <th scope="row">公历输入</th>
                    <td>2004 年 3 月 25 日 12 时（北京）</td>
                  </tr>
                  <tr>
                    <th scope="row">农历回显</th>
                    <td>{leapExample.result.lunarText}（闰二月）</td>
                  </tr>
                  <tr>
                    <th scope="row">四柱</th>
                    <td>{gz(leapExample.result.pillars.year)} {gz(leapExample.result.pillars.month)} {gz(leapExample.result.pillars.day)} {gz(leapExample.result.pillars.hour)}</td>
                  </tr>
                  <tr>
                    <th scope="row">夏令时例</th>
                    <td>1990 年 6 月 15 日 12 时：{knownNotes.find((n) => n.includes("夏令")) ?? "工具附注说明已减 1 小时"}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ExampleLoadButton detail={loadDetail(2004, 3, 25, "12:00", false)} caption="一键载入农历闰二月的例盘">
              载入闰月例盘
            </ExampleLoadButton>
          </GuideSection>
        ) : null}
        {gReports && freeSample ? (
          <GuideSection section={gReports}>
            <div className="compare-cards">
              <div className="compare-card">
                <h3>免费题小样 · 合婚（本地引擎）</h3>
                <p>{freeSample.paragraphs[0]}</p>
              </div>
              <div className="compare-card">
                <h3>云端财运报告（会员项）</h3>
                <p>财运题由云端模型读取这张盘的结构化数据逐段撰写，只在会员通道生成；合婚、复合、子女缘、流年四题在你的设备上由本地引擎当场生成并可下载 PDF。两种报告都对得回同一张盘。</p>
              </div>
            </div>
            <ExampleLoadButton detail={loadDetail(2000, 1, 1, "12:00", false)} caption="排盘后在点题卡选「合婚」，当场生成完整免费报告">
              载入例盘试免费报告
            </ExampleLoadButton>
          </GuideSection>
        ) : null}
        {content.faq?.length ? (
          <section className="section faq-section">
            <div className="container faq-col">
              <h2>{strings.faqTitle}</h2>
              <div className="table-scroll" role="region" aria-label="十二时辰对照表" tabIndex={0}>
            <table className="mini-table">
                <caption>十二时辰对照：一个时辰两小时，跨夜的那一格从 23 点起算。</caption>
                <tbody>
                  <tr>
                    <th scope="row">地支</th>
                    <td>子</td><td>丑</td><td>寅</td><td>卯</td><td>辰</td><td>巳</td>
                  </tr>
                  <tr>
                    <th scope="row">现代时间</th>
                    <td>23–01</td><td>01–03</td><td>03–05</td><td>05–07</td><td>07–09</td><td>09–11</td>
                  </tr>
                  <tr>
                    <th scope="row">地支</th>
                    <td>午</td><td>未</td><td>申</td><td>酉</td><td>戌</td><td>亥</td>
                  </tr>
                  <tr>
                    <th scope="row">现代时间</th>
                    <td>11–13</td><td>13–15</td><td>15–17</td><td>17–19</td><td>19–21</td><td>21–23</td>
                  </tr>
                </tbody>
              </table>
            </div>
              <div className="table-scroll" role="region" aria-label="干支五行阴阳生肖速查表" tabIndex={0}>
                <table className="mini-table">
                  <caption>干支速查：天干配五行与阴阳、地支配五行与生肖；天干地支按序两两相配，六十组一轮，即「六十甲子」。</caption>
                  <tbody>
                    <tr>
                      <th scope="row">天干·五行</th>
                      <td>甲·木</td><td>乙·木</td><td>丙·火</td><td>丁·火</td><td>戊·土</td><td>己·土</td><td>庚·金</td><td>辛·金</td><td>壬·水</td><td>癸·水</td>
                    </tr>
                    <tr>
                      <th scope="row">天干·阴阳</th>
                      <td>甲·阳</td><td>乙·阴</td><td>丙·阳</td><td>丁·阴</td><td>戊·阳</td><td>己·阴</td><td>庚·阳</td><td>辛·阴</td><td>壬·阳</td><td>癸·阴</td>
                    </tr>
                    <tr>
                      <th scope="row">地支·五行</th>
                      <td>子·水</td><td>丑·土</td><td>寅·木</td><td>卯·木</td><td>辰·土</td><td>巳·火</td><td>午·火</td><td>未·土</td><td>申·金</td><td>酉·金</td><td>戌·土</td><td>亥·水</td>
                    </tr>
                    <tr>
                      <th scope="row">地支·生肖</th>
                      <td>子·鼠</td><td>丑·牛</td><td>寅·虎</td><td>卯·兔</td><td>辰·龙</td><td>巳·蛇</td><td>午·马</td><td>未·羊</td><td>申·猴</td><td>酉·鸡</td><td>戌·狗</td><td>亥·猪</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <dl className="faq-list">
                {content.faq.map((item) => (
                  <div className="faq-item" key={item.question}>
                    <dt>{item.question}</dt>
                    <dd><RichText text={item.answer} /></dd>
                  </div>
                ))}
              </dl>
              <p className="faq-source">
                干支与生肖对照释义另可核对：
                <a href="https://zh.wikipedia.org/wiki/%E5%B9%B2%E6%94%AF" target="_blank" rel="noopener noreferrer">维基百科「干支」条目</a>
                （公开编纂，条目附历代历书出处）。
              </p>
            </div>
          </section>
        ) : null}
        {content.faq?.length ? null : null}
        <section className="section closing-entry" aria-labelledby="home-closing-title">
          <div className="container">
            <h2 id="home-closing-title">想现在就排一张自己的盘？</h2>
            <p>填好出生年月日与时辰，当场排出四柱、五行与每柱简读，免注册、不计次数。</p>
            <a className="btn-gold" href="#panel-bazi">开始排盘</a>
          </div>
        </section>
      </main>
      <SiteFooter config={config} strings={strings} />
    </>
  );
}

function HowSection({ section, example }: { section: PageSection; example?: ReactNode }) {
  return (
    <section className="section steps-section">
      <div className="container">
        <div className="section-head"><h2 id={section.id}>{section.title}</h2>
        <p className="section-body">
          <RichText text={section.body} />
        </p>
        </div>
        {example}
        <ol className="plain-steps">
          {section.steps?.map((step, index) => (
            <li key={index}>
              <span className="step-no">{index + 1}</span>
              <div className="step-text">
                <h3>{step.title}</h3>
                {(() => {
                  const points = step.body
                    .split("。")
                    .map((part) => part.trim())
                    .filter(Boolean);
                  return points.length > 1 ? (
                    <ul className="step-points">
                      {points.map((point, i) => {
                        const colon = point.indexOf("：");
                        return colon > 0 && colon <= 10 ? (
                          <li key={i}>
                            <strong>{point.slice(0, colon)}：</strong>
                            {point.slice(colon + 1)}。
                          </li>
                        ) : (
                          <li key={i}>{point}。</li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p><RichText text={step.body} /></p>
                  );
                })()}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function TopicsSection({ section }: { section: PageSection }) {
  return (
    <section className="section topics-section">
      <div className="container">
        <div className="section-head"><h2 id={section.id}>{section.title}</h2>
        <p className="section-body">
          <RichText text={section.body} />
        </p>
        </div>
        <div className="topic-grid">
          {(section.items ?? []).slice(0, 2).map((item) => (
            <article className="topic-card" key={item.title}>
              <h3>{item.title}</h3>
              <p><RichText text={item.body} /></p>
              {item.href ? (
                <a className="topic-card-link" href={item.href}>
                  {item.href.startsWith("#") ? `在本页点题卡选「${item.title}」` : `打开「${item.title}」题页`}
                </a>
              ) : null}
            </article>
          ))}
          <figure className="topic-photo">
            <img
              alt="紅色結婚證與白花，象徵和和美美"
              height={1300}
              loading="lazy"
              src="/images/almanac-tongshu.png"
              width={841}
            />
          </figure>
          {(section.items ?? []).slice(2).map((item) => (
            <article className="topic-card" key={item.title}>
              <h3>{item.title}</h3>
              <p><RichText text={item.body} /></p>
              {item.href ? (
                <a className="topic-card-link" href={item.href}>
                  {item.href.startsWith("#") ? `在本页点题卡选「${item.title}」` : `打开「${item.title}」题页`}
                </a>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

// ===== 新增讲解段（strat-2026-12-15-c3f218b2）：正文来自 content/home.json，
// 例盘数据全部由页面自己的排盘代码（computeBazi / 同一历法库）在构建期算出，一键载入排盘工具核对。 =====

/** 直接按钟表时间读出的四柱（同一历法代码、跳过真太阳时校正），供校正前后对照。 */
function naivePillars(year: number, month: number, day: number, time: string): [string, string, string, string] {
  const [h, m] = time.split(":").map(Number);
  const ec = Solar.fromYmdHms(year, month, day, h, m, 0).getLunar().getEightChar();
  ec.setSect(1);
  return [ec.getYear(), ec.getMonth(), ec.getDay(), ec.getTime()];
}

/** 数一组干支字符串的五行分布，归类与 lib/bazi.ts 同表。 */
function countFive(ganzhi: string): Record<Wuxing, number> {
  const counts: Record<Wuxing, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const ch of ganzhi) {
    const el = STEM_ELEMENT[ch] ?? BRANCH_ELEMENT[ch];
    if (el) counts[el] += 1;
  }
  return counts;
}

const fiveText = (counts: Record<Wuxing, number>) => WUXING_ORDER.map((el) => `${el}${counts[el]}`).join(" ");

/** 讲解段版式：标题与正文来自 content/home.json 的 section，例盘表格由 children 传入。 */
function GuideSection({ section, children }: { section?: { id: string; title: string; body: string }; children?: ReactNode }) {
  if (!section) return null;
  return (
    <section className="section guide-section">
      <div className="container">
        <div className="section-head">
          <h2 id={section.id}>{section.title}</h2>
          <p className="section-body"><RichText text={section.body} /></p>
        </div>
        {children}
      </div>
    </section>
  );
}
