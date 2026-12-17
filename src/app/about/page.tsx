import Link from "next/link";
import Image from "next/image";

import { siteConfig } from "@/config/site";
import { pageMetadata } from "@/config/metadata";
import { getAllPosts, getProjects, getSiteSettings } from "@/content/api";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata("/about", "About", siteConfig.description);

export default async function AboutPage() {
  const [settings, projects, posts] = await Promise.all([
    getSiteSettings(), getProjects(), getAllPosts(),
  ]);
  const recent = posts.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const { aboutIntro, aboutParagraphs } = settings;

  return (
    <div className="pb-10 pt-5">
      <h1 className="mb-4 text-[32px] tracking-[-0.02em]">0xApple</h1>

      <section className="mb-4 flex items-center gap-4">
        <Image
          src="/avatar.png"
          alt="Skelita Lynn"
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

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">
          <Link href="/projects" className="hover:underline">Selected projects</Link>
        </h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {projects.slice(0, 3).map((project) => (
            <li key={project.repository}>
              <a href={project.repository} className="hover:underline">
                {project.name} <span aria-hidden="true" className="text-sm text-muted">↗</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">
          <Link href="/blog" className="hover:underline">Recent writing</Link>
        </h2>
        <ul className="space-y-3">
          {recent.map((post) => (
            <li key={post.slug} className="flex flex-wrap items-baseline justify-between gap-x-4">
              <Link href={`/blog/${post.slug}`} className="hover:underline">{post.title}</Link>
              <time dateTime={post.date} className="text-sm tabular-nums text-muted">{post.date}</time>
            </li>
          ))}
        </ul>
      </section>

      <footer className="mt-7 border-t border-line pt-3 text-sm text-muted">
        <div className="flex flex-wrap gap-3">
          <a href={siteConfig.links.github} target="_blank" rel="noreferrer">GitHub</a>
          <a href={siteConfig.links.x} target="_blank" rel="noreferrer">X</a>
          <a href={siteConfig.links.email}>Email</a>
          <a href={siteConfig.links.rss}>RSS</a>
        </div>
      </footer>
    </div>
  );
}
