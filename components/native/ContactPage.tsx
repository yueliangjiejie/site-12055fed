// 聯絡我們 —— 表單卡放左邊（訪客落地即見），六類事項的說明在右側；
// 表單提交到站點自己的 /api/_site/contact，狀態行即時反饋。
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/rich";
import ContactForm from "./ContactForm";
import styles from "./ContactPage.module.css";

export default function ContactPage({
  content,
  config,
}: {
  content: PageContent;
  config: SiteConfig;
}) {
  const strings = uiStringsFor(config.language ?? "zh");
  const cta = content.ctas[0];

  return (
    <>
      <div className={`band ${styles.contactHeroBand}`}>
        <SiteHeader config={config} strings={strings} />
        <div className={`container ${styles.contactHero}`}>
          <div className={styles.contactHeroCopy}>
            <h1>{content.h1}</h1>
            <p className="hero-lede"><RichText text={content.heroText} /></p>
            {cta ? (
              <div className="hero-actions">
                <a className="btn-gold" href={cta.href}>
                  {cta.label}
                </a>
              </div>
            ) : null}
            <p className="updated-line" data-shipsite-updated>
              {strings.lastUpdated} <time dateTime="2026-12-20">2026-12-20</time>
            </p>
          </div>
          <figure className={styles.contactHeroFigure}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="兩隻白頭翁在桃花枝上一起銜著一封信"
              fetchPriority="high"
              height={590}
              loading="eager"
              src="/images/baziturn-letter.svg"
              width={1200}
            />
          </figure>
        </div>
      </div>
      <main id="main" className="page-ground">
        <section className={`section ${styles.contactFormSection}`}>
          <article className="container contact-grid">
            <div className="contact-form-col">
              <ContactForm strings={strings} />
            </div>
            <div className="contact-info-col">
              {content.sections?.map((section) => (
                <section className="contact-topic" id={section.id} key={section.id}>
                  <h2>{section.title}</h2>
                  {section.body ? (
                    <p>
                      <RichText text={section.body} />
                    </p>
                  ) : null}
                  {section.items?.length ? (
                    <ol className="flow-diagram">
                      {section.items.map((item, index) => (
                        <li key={item.title}>
                          <span className="flow-step-index" aria-hidden="true">{index + 1}</span>
                          <span>
                            <strong>{item.title}</strong>：
                            <RichText text={item.body} />
                          </span>
                        </li>
                      ))}
                    </ol>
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
            </div>
          </article>
        </section>
        <section className="section contact-return-section">
          <div className="contact-return">
            <p>
              {strings.contactReturnText}{" "}
              <a className="quiet-link" href="/">{strings.contactReturnLink}</a>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} strings={strings} />
    </>
  );
}
