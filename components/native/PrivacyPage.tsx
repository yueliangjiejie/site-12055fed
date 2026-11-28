// 隐私政策页 —— 版式见 LegalDoc（法务文档的共同版式）。
import LegalDoc from "@/components/site/LegalDoc";
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

export default function PrivacyPage({
  content,
  config,
}: {
  content: PageContent;
  config: SiteConfig;
}) {
  return <LegalDoc config={config} content={content} path="/privacy/" />;
}
