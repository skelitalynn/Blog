
import { BlogList } from "@/components/blog-list";
import { pageMetadata } from "@/config/metadata";
import { getAllPosts, publicPosts } from "@/content/api";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata("/blog", "Posts", "Technical articles by Skelita Lynn, organized by topic.");

export default async function BlogPage() {
  const [posts, articles] = await Promise.all([getAllPosts(), publicPosts()]);
  const index = Object.fromEntries(articles.map(p => [p.slug,
    [p.title, p.excerpt, ...p.tags, ...[p.content].flat()].join(" ").toLowerCase(),
  ]));

  return <BlogList posts={posts} index={index} />;
}
