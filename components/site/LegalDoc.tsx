// 法务页（隐私 / 条款 / Cookie）的共同文档版式：
// 窄朱砂横幅 + 居中阅读栏，逐节渲染 content.sections，正文里的
// [文字](链接) 由 RichText 处理。三页各有一个很薄的入口文件。
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/rich";

export default function LegalDoc({
  content,
  config,
}: {
  content: PageContent;
  config: SiteConfig;
}) {
  const strings: UiStrings = uiStringsFor(config.language ?? "zh");
  const schema = content.schema as { dateModified?: string } | undefined;
  const updated = schema?.dateModified ?? new Date().toISOString().slice(0, 10);
  return (
    <>
      <div className="band band-narrow">
        <SiteHeader config={config} strings={strings} />
        <div className="container narrow-head">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="hero-lede"><RichText text={content.heroText} /></p> : null}
          {updated ? (
            <p className="updated-line" data-shipsite-updated>
              {strings.lastUpdated} <time dateTime={updated}>{updated}</time>
            </p>
          ) : null}
        </div>
      </div>
      <main id="main" className="page-ground">
        <div className="container reading-col">
          <article>
          {content.sections?.map((section) => (
            <section className="legal-section" id={section.id} key={section.id}>
              <h2>{section.title}</h2>
              {section.body.split(/\n+/).map((para, index) => (
                <p key={index}>
                  <RichText text={para} />
                </p>
              ))}
            </section>
          ))}
          {content.ctas?.length ? (
            <p className="legal-ctas">
              {content.ctas.map((cta) => (
                <a className="quiet-link" href={cta.href} key={cta.href}>
                  {cta.label}
                </a>
              ))}
            </p>
          ) : null}
          </article>
        </div>
      </main>
      <SiteFooter config={config} strings={strings} />
    </>
  );
}
