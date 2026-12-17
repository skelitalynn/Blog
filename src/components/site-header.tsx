"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { siteConfig } from "@/config/site";

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="masthead shell">
      <Link href="/about" className="wordmark">0xApple</Link>
      <nav aria-label="Main">
        {siteConfig.nav.map(item => {
          const active = pathname === item.href || (item.href === "/blog" && pathname.startsWith("/blog/"));
          return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
            {item.label}
          </Link>;
        })}
        <Link href="/studio" className="write-link" lang="zh-CN" aria-current={pathname === "/studio" ? "page" : undefined}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 16 16.7 3.3a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L8 20l-5 1zM14 6l4 4"/>
          </svg>
          写博客
        </Link>
      </nav>
    </header>
  );
}
