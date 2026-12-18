import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import ContactPage from "./ContactPage";
import CookiesPage from "./CookiesPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import TermsPage from "./TermsPage";
import TopicPage from "./TopicPage";
import BaziPage from "./BaziPage";
import HepanPage from "./HepanPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.
// 2026-12-02 (repair): the seven topic pages the owner asked for share one
// native layout (TopicPage), so each route renders its own content with the
// site's chrome instead of the fallback composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/bazi/": BaziPage,
  "/hepan/": HepanPage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/terms/": TermsPage,
  "/zinv-yuan/": TopicPage,
  "/fuhe/": TopicPage,
  "/methodology/": TopicPage,
  "/taisui/": TopicPage,
  "/liunian/": TopicPage,
  "/hehun/": TopicPage,
  "/ziwei-paipan/": TopicPage,
};
