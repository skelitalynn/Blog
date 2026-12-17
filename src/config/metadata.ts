import type { Metadata } from "next";

import { siteConfig } from "./site";

const configuredUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000");
if (!["http:", "https:"].includes(configuredUrl.protocol) || configuredUrl.pathname !== "/"
    || configuredUrl.search || configuredUrl.hash || configuredUrl.username || configuredUrl.password) {
  throw new Error("NEXT_PUBLIC_SITE_URL must be an HTTP(S) origin without a path");
}

export const siteUrl = configuredUrl.origin;

export function pageMetadata(path: string, title: string, description: string, date?: string): Metadata {
  const url = siteUrl + path;
  const fullTitle = `${title} | ${siteConfig.name}`;
  const images = [`${siteUrl}/avatar.png`];
  return {
    title,
    description,
    alternates: {
      canonical: url,
      types: { "application/rss+xml": siteUrl + siteConfig.links.rss },
    },
    openGraph: {
      ...(date ? { type: "article", publishedTime: date } : { type: "website" }),
      url,
      siteName: siteConfig.name,
      title: fullTitle,
      description,
      images,
    },
    twitter: { card: "summary", title: fullTitle, description, images },
  };
}
