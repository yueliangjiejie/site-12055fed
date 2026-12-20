// 專題頁（子女緣 / 複合 / 方法 / 犯太歲 / 流年 / 合婚 / 紫微）共用的版式：
// 硃砂頁頭（h1 + 導語 + 一個回到工具的按鈕）→ 一條窄閱讀欄（每節 h2 + 正文 /
// 條目 / 表格）→ 問答 → 結尾把訪客送回首頁工具。內容全部來自 content/<key>.json。
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/rich";

export default function TopicPage({
  content,
  config,
}: {
  content: PageContent;
  config: SiteConfig;
}) {
  const strings = uiStringsFor(config.language ?? "zh");
  const cta = content.ctas[0];
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  const asidePoints = content.topicAside?.points ?? [
    strings.topicAsidePoint1,
    strings.topicAsidePoint2,
    strings.topicAsidePoint3,
  ];
  const showPricingLink = content.topicAside?.showPricingLink ?? false;
  // 最後更新標記：與 LegalDoc 同一種讀法（content.schema.dateModified），
  // 未給日期的專題頁維持原樣、不渲染任何標記。
  const schema = content.schema as { dateModified?: string } | undefined;
  const updated = schema?.dateModified;

  return (
    <>
      <div className="band band-narrow">
        <SiteHeader config={config} strings={strings} />
        <div className="container narrow-head">
          <h1>{content.h1}</h1>
          <p className="hero-lede">
            <RichText text={content.heroText} />
          </p>
          {updated ? (
            <p className="updated-line" data-shipsite-updated>
              {strings.lastUpdated} <time dateTime={updated}>{updated}</time>
            </p>
          ) : null}
          {cta ? (
            <div className="hero-actions">
              <a className="btn-gold" href={cta.href}>
                {cta.label}
              </a>
            </div>
          ) : null}
        </div>
      </div>
      <main id="main" className="page-ground">
        <article className="container topic-layout">
          <div className="topic-prose">
            {sections.map((section) => (
              <section className="topic-section" id={section.id} key={section.id}>
                <h2>{section.title}</h2>
                {section.body ? (
                  section.body
                    .split("\n\n")
                    .filter(Boolean)
                    .map((para) => (
                      <p key={para.slice(0, 16)}>
                        <RichText text={para} />
                      </p>
                    ))
                ) : null}
                {section.flow?.length ? (
                  <ol className="flow-diagram">
                    {section.flow.map((step, index) => (
                      <li key={step.slice(0, 16)}>
                        <span className="flow-step-index" aria-hidden="true">{index + 1}</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}
                {section.items?.length ? (
                  <ul className="topic-list">
                    {section.items.map((item) => (
                      <li key={item.title ?? item.body}>
                        {item.title ? <strong className="topic-item-title"><RichText text={item.title} /></strong> : null}
                        <RichText text={item.body} />
                      </li>
                    ))}
                  </ul>
                ) : null}
                {section.table ? (
                  <div className="table-wrap">
                    <table>
                      <caption>{section.table.caption ?? section.title}</caption>
                      <thead>
                        <tr>
                          {section.table.columns.map((column) => (
                            <th key={column} scope="col">
                              {column}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {section.table.rows.map((row, index) => (
                          <tr key={`${section.id}-${index}`}>
                            {(Array.isArray(row) ? row : row.cells).map((cell, cellIndex) =>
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
                ) : null}
              </section>
            ))}
            {faq.length ? (
              <section className="topic-section topic-faq" id="faq">
                <h2>{content.faqTitle ?? strings.faqTitle}</h2>
                <dl>
                  {faq.map((entry) => (
                    <div className="faq-item" key={entry.question}>
                      <dt>{entry.question}</dt>
                      <dd>
                        <RichText text={entry.answer} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}
          </div>
          <aside className="topic-aside">
            <div className="topic-aside-card">
              <p className="topic-aside-title">
                {content.topicAside?.title ?? strings.topicAsideTitle}
              </p>
              <ul>
                {asidePoints.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              {showPricingLink && cta ? (
                <a className="quiet-link" href="/pricing/">
                  {strings.seePlans}
                </a>
              ) : null}
            </div>
          </aside>
        </article>
        <section className="closing-entry topic-closing">
          <div className="container">
            <h2>{content.topicClosing?.title ?? strings.topicClosingTitle}</h2>
            <p><RichText text={content.topicClosing?.body ?? strings.topicClosingBody} /></p>
            {cta ? (
              <a className="btn-gold" href={cta.href}>
                {cta.label}
              </a>
            ) : null}
          </div>
        </section>
      </main>
      <SiteFooter config={config} strings={strings} />
    </>
  );
}
