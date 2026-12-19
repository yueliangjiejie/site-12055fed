"use client";
// 全站页眉与页脚：品牌印记 + 导航（含手机菜单）+ 页脚三组链接与小字。
// 文案全部来自 ui-strings 与 config（作为 props 传入，这里不 import site-config）。
import { useState } from "react";
import { usePathname } from "next/navigation";
import type { SiteConfig } from "@/lib/site-config";
import type { UiStrings } from "@/lib/ui-strings";

function samePath(a: string, b: string): boolean {
  const norm = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") || "/" : p);
  return norm(a) === norm(b);
}

export function SiteHeader({ config, strings, currentPath }: { config: SiteConfig; strings: UiStrings; currentPath?: string }) {
  const [open, setOpen] = useState(false);
  // 当前路径由 usePathname 得出；currentPath 仅作可选覆盖（如平台壳组件传入）。
  const pathname = usePathname();
  const path = currentPath ?? (pathname || "/");
  const nav = config.nav ?? [];
  const link = (item: { label: string; href: string }, extra?: string) => (
    <a
      key={item.href + (extra ?? "")}
      className={extra ?? "nav-link"}
      href={item.href}
      aria-current={samePath(item.href, path) ? "page" : undefined}
      onClick={() => setOpen(false)}
    >
      {item.label}
    </a>
  );
  return (
    <header className="site-header">
      <a className="skip-link" href="#main">
        {strings.skip}
      </a>
      <div className="container header-row">
        <a className="brand" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={config.brandLogo ?? undefined} alt="" width={30} height={30} />
          {config.brandName}
        </a>
        <nav className="nav-group" aria-label="主导航">
          {nav.map((item) => link(item))}
        </nav>
        <button
          type="button"
          className="menu-btn mobile-nav-btn"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? strings.closeMenu : strings.openMenu}
          onClick={() => setOpen((v) => !v)}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            {open ? (
              <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            ) : (
              <path d="M2.5 5.5h15M2.5 10h15M2.5 14.5h15" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            )}
          </svg>
        </button>
      </div>
      <nav id="mobile-nav" className="menu-panel mobile-nav-panel" hidden={!open} aria-label="手机导航">
        {nav.map((item) => link(item, undefined))}
      </nav>
    </header>
  );
}

export function SiteFooter({ config, strings }: { config: SiteConfig; path?: string; strings: UiStrings }) {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <a className="brand" href="/">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={config.brandLogo ?? undefined} alt="" width={30} height={30} />
              {config.brandName}
            </a>
            <p className="footer-blurb">{strings.footerBlurb}</p>
            {config.contactEmail ? (
              <p className="footer-contact">
                <a href={`mailto:${config.contactEmail}`}>{config.contactEmail}</a>
              </p>
            ) : null}
          </div>
          {(config.footerGroups ?? []).map((group) => (
            <nav className="footer-group" key={group.title} aria-label={group.title}>
              <h3>{group.title}</h3>
              {group.links.map((item) => (
                <a key={item.href} href={item.href}>
                  {item.label}
                </a>
              ))}
            </nav>
          ))}
        </div>
        <div className="footer-small">
          <span>© {year} {config.brandName}</span>
          <span>{config.footerNote || strings.footerRights}</span>
          <a className="footer-credit" href="https://shipsite.ai" rel="noopener">由 ShipSite 构建</a>
        </div>
      </div>
    </footer>
  );
}
