// 聯絡我們 —— 表單卡放左邊（訪客落地即見），六類事項的說明在右側；
// 表單提交到站點自己的 /api/_site/contact，狀態行即時反饋。
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/rich";
import ContactForm from "./ContactForm";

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
      <div className="band band-narrow">
        <SiteHeader config={config} strings={strings} />
        <div className="container narrow-head">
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
            {strings.lastUpdated} <time dateTime={new Date().toISOString().slice(0, 10)}>{new Date().toISOString().slice(0, 10)}</time>
          </p>
        </div>
        <figure className="band-media">
          <img alt="攤開的信紙與毛筆" height={1254} loading="lazy" src="/images/contact-letter.png" width={1880} />
        </figure>
      </div>
      <main id="main" className="page-ground">
        <section className="section">
          <article className="container contact-grid">
            <div className="contact-form-col">
              <ContactForm strings={strings} />
            </div>
            <div className="contact-info-col">
              {content.sections?.map((section) => (
                <section className="contact-topic" id={section.id} key={section.id}>
                  <h2>{section.title}</h2>
                  <p>
                    <RichText text={section.body} />
                  </p>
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
