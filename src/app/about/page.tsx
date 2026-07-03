import type { Metadata } from "next";
import Image from "next/image";

import { siteConfig } from "@/config/site";
import { getSiteSettings } from "@/content/api";

export const metadata: Metadata = {
  title: "Apple",
  description: "About the author and design philosophy.",
};

export default async function AboutPage() {
  const settings = await getSiteSettings();
  const { aboutIntro, aboutParagraphs } = settings;

  return (
    <div className="pb-10 pt-5">
      <h1 className="mb-4 text-[32px] tracking-[-0.02em]">Apple</h1>

      <section className="mb-4 flex items-center gap-4">
        <Image
          src="/avatar.png"
          alt="Avatar"
          width={150}
          height={150}
          className="h-[150px] w-[150px] rounded-full border border-line object-cover"
        />
        <p className="text-[15px] text-muted">{aboutIntro}</p>
      </section>

      <section className="space-y-3">
        {aboutParagraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </section>

      <footer className="mt-7 border-t border-line pt-3 text-sm text-muted">
        <div className="flex flex-wrap gap-3">
          <a href={siteConfig.links.github} target="_blank" rel="noreferrer">GitHub</a>
          <a href={siteConfig.links.x} target="_blank" rel="noreferrer">X</a>
          <a href={siteConfig.links.email}>Email</a>
        </div>
      </footer>
    </div>
  );
}
