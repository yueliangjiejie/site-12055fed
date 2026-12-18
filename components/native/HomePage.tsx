// 首頁 —— 感情合盤主題：「看懂兩個人的相處方式」，口號「看懂命盤，想清楚下一步。」
// 主按鈕「開始雙人合盤」直達 /hepan/，次按鈕「先看自己的命盤」到 /bazi/；
// 給可讀的婚前對話範例與免費範圍說明；排盤工具（八字／紫微／點題報告）在頁面下方。
// 免費免登入：沒有會員、訂閱與收費入口。
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/rich";
import PaipanTool from "./PaipanTool";

export default function HomePage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const strings = uiStringsFor(config.language ?? "zh");
  const [primaryCta, secondaryCta] = content.ctas;
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];

  return (
    <>
      <div className="band">
        <SiteHeader config={config} strings={strings} />
        <div className="container">
          <h1>{content.h1}</h1>
          <p className="hero-lede">
            <RichText text={content.heroText} />
          </p>
          <div className="hero-actions">
            {primaryCta ? (
              <a className="btn-gold" href={primaryCta.href}>{primaryCta.label}</a>
            ) : null}
            {secondaryCta ? (
              <a className="btn-ghost" href={secondaryCta.href}>{secondaryCta.label}</a>
            ) : null}
          </div>
          <p className="hero-note">免費、免註冊：排盤在你自己的裝置上用曆法算出，不用聯網。</p>
        </div>
      </div>
      <main id="main" className="page-ground">
        <PaipanTool strings={strings} />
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
