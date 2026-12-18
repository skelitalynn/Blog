import { GuestbookButton } from "@/components/pet/loader";
import { projectControls } from "@/studio/project-controls";
import { ProjectList } from "@/components/project-list";
import Link from "next/link";
import Image from "next/image";
import { siteConfig } from "@/config/site";
import { pageMetadata } from "@/config/metadata";
import { getAllPosts, getProjects, getSiteSettings } from "@/content/api";
import { PostRow } from "@/components/post-row";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata("/about", "About", siteConfig.description);

export default async function AboutPage() {
  const [settings, projects, posts, author] = await Promise.all([
    getSiteSettings(), getProjects(), getAllPosts(), projectControls(),
  ]);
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
        <ProjectList initial={projects} author={author} about />
      </section>
      <section>
        <h2><Link href="/blog">Writing</Link></h2>
        <ul>{posts.slice(0, 3).map(post => <PostRow key={post.slug} post={post} />)}</ul>
      </section>
      <footer>
        <a href={siteConfig.links.github}>GitHub</a>
        <a href={siteConfig.links.x}>X</a>
        <a href={siteConfig.links.email}>Email</a>
        <GuestbookButton />
      </footer>
    </div>
  );
}
