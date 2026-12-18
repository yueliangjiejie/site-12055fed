// /hepan/ 八字合盤頁：硃砂頁頭 → 雙人合盤工具（HepanTool）→ 章節與問答 → 頁尾。
// 內容來自 content/hepan.json；工具用 lib/hehun.ts 的 computeHehun 本機計算。
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/rich";
import HepanTool from "./HepanTool";

export default function HepanPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const strings = uiStringsFor(config.language ?? "zh");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];

  return (
    <>
      <div className="band band-narrow">
        <SiteHeader config={config} strings={strings} />
        <div className="container narrow-head">
          <h1>{content.h1}</h1>
          <p className="hero-lede">
            <RichText text={content.heroText} />
          </p>
          <div className="hero-actions">
            <a className="btn-gold" href="#hepan-tool">直接開始排兩張盤</a>
          </div>
        </div>
      </div>
      <main id="main" className="page-ground">
        <HepanTool strings={strings} />
        <article className="container topic-layout">
          <div className="topic-prose">
            {sections.map((section) => (
              <section className="topic-section" id={section.id} key={section.id}>
                <h2>{section.title}</h2>
                {section.body
                  ? section.body
                      .split("\n\n")
                      .filter(Boolean)
                      .map((para) => (
                        <p key={para.slice(0, 16)}>
                          <RichText text={para} />
                        </p>
                      ))
                  : null}
                {section.items?.length ? (
                  <ul className="topic-list">
                    {section.items.map((item) => (
                      <li key={item.title ?? item.body}>
                        {item.title ? <strong>{item.title}</strong> : null}
                        {item.title ? " " : null}
                        <RichText text={item.body} />
                      </li>
                    ))}
                  </ul>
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
        </article>
      </main>
      <SiteFooter config={config} strings={strings} />
    </>
  );
}
