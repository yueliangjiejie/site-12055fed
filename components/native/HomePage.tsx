// 首页 —— 朱砂横幅（题图 + 例盘小样）+ 白色排盘卡（八字 / 紫微 / 合婚，
// PaipanTool 内含第四个工具「按烦恼点题」的服务器报告卡）+ 步骤 + 题目卡
// + 签筒宽幅 + 常见问答 + 页脚。例盘是构建期用本站同一套历法代码算出的真盘。
import type { ReactNode } from "react";
import { computeBazi, type BaziResult } from "@/lib/bazi";
import type { PageContent, PageSection } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import PaipanTool from "./PaipanTool";
import ExampleLoadButton from "./ExampleLoadButton";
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
  const primaryCta = content.ctas[0];
  const secondaryCta = content.ctas[1];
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
        例盘样张（手机）：与本页示例盘同一张盘，以
        <a rel="license noopener noreferrer" href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank">CC0 1.0 公有领域</a>
        {strings.exampleCaptionTail}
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
            <p className="hero-lede"><RichText text={content.heroText} /></p>
            <div className="hero-actions">
              {primaryCta ? (
                <a className="quiet-link" href={primaryCta.href}>
                  {primaryCta.label}
                </a>
              ) : null}
              {secondaryCta ? (
                <a className="quiet-link" href={secondaryCta.href}>
                  {secondaryCta.label}
                </a>
              ) : null}
            </div>
          </div>
          <div className="hero-side">
            {example.ok ? (
              <ExampleLoadButton
                caption={strings.exampleLoad}
                detail={{ y: "2000", m: "1", d: "1", t: "12:00", u: "no", p: "北京" }}
              >
                <ExamplePillars result={example.result} strings={strings} />
              </ExampleLoadButton>
            ) : null}
          </div>
        </div>
      </div>
      <main id="main" className="page-ground">
        <PaipanTool
          middleHead={
            <>
              {how ? <HowSection section={how} example={stepsFigure} /> : null}
              {topics ? <TopicsSection section={topics} /> : null}
            </>
          }
          phoneExample={<div className="only-phone">{exampleFigure}</div>}
          strings={strings}
        />
        <section className="gallery-band band-deep">
          <div className="container">
            <div className="gallery-grid">
              <figure className="gallery-figure">
                <img
                  alt="庙里求签用的竹签筒与签支"
                  height={1300}
                  loading="lazy"
                  src="/images/qiantong.png"
                  width={867}
                />
              </figure>
              <figure className="gallery-figure">
                <img
                  alt="红案上点燃的三炷线香"
                  height={1253}
                  loading="lazy"
                  src="/images/hero-xiang.png"
                  width={1880}
                />
              </figure>
            </div>
          </div>
        </section>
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
              <dl className="faq-list">
                {content.faq.map((item) => (
                  <div className="faq-item" key={item.question}>
                    <dt>{item.question}</dt>
                    <dd><RichText text={item.answer} /></dd>
                  </div>
                ))}
              </dl>
              <div className="table-scroll" role="region" aria-label="干支五行生肖速查表" tabIndex={0}>
                <table className="mini-table">
                  <caption>干支速查：天干配五行、地支配生肖，天干地支按序两两相配，六十组一轮，即「六十甲子」。</caption>
                  <tbody>
                    <tr>
                      <th scope="row">天干·五行</th>
                      <td>甲·木</td><td>乙·木</td><td>丙·火</td><td>丁·火</td><td>戊·土</td><td>己·土</td><td>庚·金</td><td>辛·金</td><td>壬·水</td><td>癸·水</td>
                    </tr>
                    <tr>
                      <th scope="row">地支·生肖</th>
                      <td>子·鼠</td><td>丑·牛</td><td>寅·虎</td><td>卯·兔</td><td>辰·龙</td><td>巳·蛇</td><td>午·马</td><td>未·羊</td><td>申·猴</td><td>酉·鸡</td><td>戌·狗</td><td>亥·猪</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="faq-source">
                干支与生肖对照释义另可核对：
                <a href="https://zh.wikipedia.org/wiki/%E5%B9%B2%E6%94%AF" target="_blank" rel="noopener noreferrer">维基百科「干支」条目</a>
                （公开编纂，条目附历代历书出处）。
              </p>
            </div>
          </section>
        ) : null}
        <div className="container">
          <p className="updated-line" data-shipsite-updated>
            {strings.lastUpdated}：<time dateTime={new Date().toISOString().slice(0, 10)}>
              {new Date().toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Shanghai" })}
            </time>
          </p>
        </div>
            <section className="container closing-entry" aria-labelledby="closing-head">
        <h2 id="closing-head">看完介绍，直接排你自己的盘</h2>
        <p>输入出生年月日、时辰与出生地，当场看到四柱与十二宫，再决定要不要点题。</p>
        <a className="closing-action" href="#panel-bazi">开始排盘</a>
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
              alt="庙廊下挂着的一排红灯笼"
              height={1200}
              loading="lazy"
              src="/images/temple-lanterns.png"
              width={900}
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
