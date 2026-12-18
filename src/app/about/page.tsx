import Link from "next/link";
import Image from "next/image";
import { siteConfig } from "@/config/site";
import { pageMetadata } from "@/config/metadata";
import { getAllPosts, getProjects, getSiteSettings } from "@/content/api";
import { PostRow } from "@/components/post-row";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata("/about", "About", siteConfig.description);

export default async function AboutPage() {
  const [settings, projects, posts] = await Promise.all([getSiteSettings(), getProjects(), getAllPosts()]);
  return (
    <div className="profile">
      <div className="identity">
        <Image src="/avatar.png" alt="" width={68} height={68} priority />
        <div>
          <h1 className="page-title">Skelita Lynn</h1>
          <p>{settings.aboutIntro}</p>
        </div>
      </div>
      <section>
        <h2><Link href="/projects">Projects</Link></h2>
        <ul className="featured-projects">
          {projects.slice(0, 3).map(project => (
            <li key={project.repository}>
              <a href={project.repository} aria-label={project.name}>
                <h3>
                  {project.wordmark ? (
                    <Image {...project.wordmark} alt={project.name} unoptimized />
                  ) : project.name}
                </h3>
                <p>{project.summary}</p>
                <span aria-hidden="true">↗</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2><Link href="/blog">Writing</Link></h2>
        <ul>{posts.slice(0, 3).map(post => <PostRow key={post.slug} post={post} />)}</ul>
      </section>
      <footer>
        <a href={siteConfig.links.github}>GitHub</a>
        <a href={siteConfig.links.x}>X</a>
        <a href={siteConfig.links.email}>Email</a>
        <a href={siteConfig.links.rss}>RSS</a>
      </footer>
    </div>
  );
}
