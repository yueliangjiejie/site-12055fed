// Cookie 政策頁 —— 版式見 LegalDoc（法務文件的共同版式）。
import LegalDoc from "@/components/site/LegalDoc";
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

export default function CookiesPage({
  content,
  config,
}: {
  content: PageContent;
  config: SiteConfig;
}) {
  return <LegalDoc config={config} content={content} />;
}
