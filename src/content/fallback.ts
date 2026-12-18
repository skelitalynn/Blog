import { siteConfig } from "@/config/site";

import type { SiteSettings } from "./types";

export const fallbackSiteSettings: SiteSettings = {
  title: siteConfig.title,
  description: siteConfig.description,
  aboutIntro: "AI agents · Web3 · Full-stack development",
};
