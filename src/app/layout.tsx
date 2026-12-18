import type { Metadata } from "next";

import { PetLoader } from "@/components/pet/loader";
import { SiteHeader } from "@/components/site-header";
import { siteUrl } from "@/config/metadata";
import { siteConfig } from "@/config/site";

import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  authors: [{ name: "Skelita Lynn" }],
  icons: { icon: "/favicon.ico?v=avatar-original-v3" },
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
        <PetLoader>
          <main className="shell">{children}</main>
        </PetLoader>
      </body>
    </html>
  );
}
