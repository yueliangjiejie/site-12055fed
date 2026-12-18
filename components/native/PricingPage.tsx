// 會員方案與價格 —— 兩張方案卡（免費 / 會員）並排，會員卡帶首月價大字、
// 劃線原價與「之後」小字；支付尚未接入，會員卡暫以「即將開通」佔位，不設結賬入口；
// 下方是三列對照表與賬單問答。
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText, splitSentences } from "@/components/site/rich";
import ResultsCount from "@/components/native/ResultsCount";

export default function PricingPage({
  content,
  config,
}: {
  content: PageContent;
  config: SiteConfig;
}) {
  const strings = uiStringsFor(config.language ?? "zh");
  // Sections are looked up by id, not by position, so the content file can grow
  // (行情怎麼看 / 本站的收法) without re-numbering this page's blocks.
  const sections = content.sections ?? [];
  const plans = sections.find((s) => s.id === "plans");
  const marketPrice = sections.find((s) => s.id === "market-price");
  const ourPrice = sections.find((s) => s.id === "our-price");
  const comparison = sections.find((s) => s.id === "comparison");
  const billing = sections.find((s) => s.id === "faq");
  const free = plans?.items?.[0];
  const member = plans?.items?.[1];
  const freeCta = content.ctas[0];
  const memberFeatures = member
    ? splitSentences(member.body).filter((sentence) => !sentence.includes("$"))
    : [];
  const table = comparison?.table;

  return (
    <>
      <div className="band band-narrow">
        <SiteHeader config={config} strings={strings} />
        <div className="container narrow-head">
          <h1>{content.h1}</h1>
          <p className="hero-lede"><RichText text={content.heroText} /></p>
          <p className="updated-line" data-shipsite-updated>
            {strings.lastUpdated} <time dateTime={new Date().toISOString().slice(0, 10)}>{new Date().toISOString().slice(0, 10)}</time>
          </p>
        </div>
        <figure className="band-media">
          <img alt="翻開的通書（老黃曆）" height={1300} loading="lazy" src="/images/almanac-tongshu.png" width={841} />
        </figure>
      </div>
      <main id="main" className="page-ground">
        <section className="section plans-section" id={plans?.id}>
          <div className="container plan-grid">
            <article className="plan-card">
              <h3>{free?.title}</h3>
              <p className="price-figure">$0</p>
              <p className="price-note">{strings.planFreeTag}</p>
              <ul className="plan-features">
                {free ? splitSentences(free.body).map((feature) => <li key={feature}><RichText text={feature} /></li>) : null}
              </ul>
              {freeCta ? (
                <a className="btn-secondary" href={freeCta.href}>
                  {freeCta.label}
                </a>
              ) : null}
            </article>
            <article className="plan-card plan-card--featured">
              <p className="plan-badge">{strings.mostPopular}</p>
              <h3>{member?.title}</h3>
              <p className="price-figure">
                $4.9<span className="price-period">/首月</span>
              </p>
              <p className="price-line">
                <s className="price-strike">$8.90</s>
                <span className="price-then">{strings.thenPrice} $8.9/月</span>
              </p>
              <ul className="plan-features">
                {memberFeatures.map((feature) => (
                  <li key={feature}><RichText text={feature} /></li>
                ))}
                <li>首月價僅限新客戶一次</li>
              </ul>
              <p className="plan-soon">{strings.comingSoon}</p>
            </article>
          </div>
          {/* 報價旁的真實證明：近 7 天結果數從本站事件記錄即時讀出，介面不可用就整行不渲染。 */}
          <p className="trust-line"><ResultsCount /></p>
          <p className="trust-line">{strings.trustLine}</p>
        </section>
        {marketPrice ? (
          <section className="section topics-section">
            <div className="container">
              <h2 id={marketPrice.id}>{marketPrice.title}</h2>
              <p className="section-body"><RichText text={marketPrice.body} /></p>
              {marketPrice.table ? (
                <div className="table-wrap">
                  <table>
                    {marketPrice.table.caption ? (
                      <caption>{marketPrice.table.caption}</caption>
                    ) : null}
                    <thead>
                      <tr>
                        {marketPrice.table.columns.map((column) => (
                          <th key={column} scope="col">{column}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {marketPrice.table.rows.map((row, index) => (
                        <tr key={`${marketPrice.id}-${index}`}>
                          {row.cells.map((cell, cellIndex) =>
                            cellIndex === 0 ? (
                              <th key={cellIndex} scope="row">{cell}</th>
                            ) : (
                              <td key={cellIndex}><RichText text={cell} /></td>
                            ),
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ul className="topic-list">
                  {marketPrice.items?.map((item) => (
                    <li key={item.title}>
                      <strong className="topic-item-title">{item.title}</strong> <RichText text={item.body} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        ) : null}
        {ourPrice ? (
          <section className="section topics-section">
            <div className="container">
              <h2 id={ourPrice.id}>{ourPrice.title}</h2>
              <p className="section-body"><RichText text={ourPrice.body} /></p>
              <ul className="topic-list">
                {ourPrice.items?.map((item) => (
                  <li key={item.title}>
                    <strong className="topic-item-title">{item.title}</strong> <RichText text={item.body} />
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}
        {comparison ? (
          <section className="section">
            <div className="container">
              <h2 id={comparison.id}>{comparison.title}</h2>
              <p className="section-body">
                <RichText text={comparison.body} />
              </p>
              {table ? (
                <>
                  <div className="table-wrap">
                    <table>
                      {table.caption ? <caption>{table.caption}</caption> : null}
                      <thead>
                        <tr>
                          {table.columns.map((column, index) => (
                            <th key={index} scope="col">
                              {column}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {table.rows.map((row, rowIndex) => (
                          <tr key={rowIndex}>
                            {row.cells.map((cell, cellIndex) =>
                              cellIndex === 0 ? (
                                <th key={cellIndex} scope="row">
                                  {cell}
                                </th>
                              ) : (
                                <td key={cellIndex}>{cell}</td>
                              ),
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {table.lastCheckedAt ? (
                    <p className="table-note">
                      {strings.tableNote}{" "}
                      <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
                    </p>
                  ) : null}
                </>
              ) : null}
            </div>
          </section>
        ) : null}
        {billing ? (
          <section className="section">
            <div className="container faq-col">
              <h2 id={billing.id}>{billing.title}</h2>
              <p className="section-body">
                <RichText text={billing.body} />
              </p>
              {content.faq?.length ? (
                <dl className="faq-list">
                  {content.faq.map((item) => (
                    <div className="faq-item" key={item.question}>
                      <dt>{item.question}</dt>
                      <dd><RichText text={item.answer} /></dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={config} strings={strings} />
    </>
  );
}
