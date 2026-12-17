import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { siteUrl } from "@/config/metadata";
import { siteConfig } from "@/config/site";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  authors: [{ name: "Skelita Lynn" }],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <SiteHeader />
        <main className="mx-auto min-h-[calc(100dvh-6rem)] w-full max-w-[760px] px-[22px] py-[18px]">
          <div className="border-t border-line" />
          {children}
        </main>
      </body>
    </html>
  );
}
