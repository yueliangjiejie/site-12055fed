// 联系我们 —— 表单卡放左边（访客落地即见），六类事项的说明在右侧；
// 表单提交到站点自己的 /api/_site/contact，状态行即时反馈。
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
          <img alt="摊开的信纸与毛笔" height={1254} loading="lazy" src="/images/contact-letter.png" width={1880} />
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
          <div className="contact-return">
            <p>
              {strings.contactReturnText}{" "}
              <a className="quiet-link" href="/">{strings.contactReturnLink}</a>
            </p>
          </div>
        </section>
      </main>
      {/* 记录小标题实际渲染字号，供验证层级（正文 17px，小标题 ≥24px） */}
      <script
        dangerouslySetInnerHTML={{
          __html:
            "try{var f=function(){var h=document.querySelector('.contact-topic h2');if(h){document.documentElement.dataset.contactH2Px=String(Math.round(parseFloat(getComputedStyle(h).fontSize)));}};if(document.readyState==='complete')f();else window.addEventListener('load',f);}catch(e){}",
        }}
      />
      <SiteFooter config={config} strings={strings} />
    </>
  );
}
