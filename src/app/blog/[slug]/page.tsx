import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { pageMetadata } from "@/config/metadata";
import { PostBody } from "@/components/post-body";
import { getAllPosts, getPostBySlug } from "@/content/api";

type BlogArticlePageProps = {
  params: { slug: string };
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: BlogArticlePageProps): Promise<Metadata> {
  const post = await getPostBySlug(params.slug);
  if (!post) return { title: "Post not found" };

  return pageMetadata(`/blog/${post.slug}`, post.title, post.excerpt, post.date);
}

export default async function BlogArticlePage({ params }: BlogArticlePageProps) {
  const post = await getPostBySlug(params.slug);
  if (!post) notFound();

  const allPosts = await getAllPosts();
  const related = allPosts
    .filter(item => item.slug !== post.slug)
    .map(item => ({ item, score: item.tags.filter(tag => post.tags.includes(tag)).length }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score).slice(0, 3);
  const index = allPosts.findIndex((item) => item.slug === params.slug);
  const prev = index > 0 ? allPosts[index - 1] : null;
  const next = index < allPosts.length - 1 ? allPosts[index + 1] : null;

  return (
    <article className="pb-10 pt-5">
      <header className="mb-6">
        <h1 className="mb-2 text-[42px] leading-[1.1] tracking-[-0.03em]">{post.title}</h1>
        <p className="text-sm text-muted">{post.date}</p>
      </header>

      <PostBody content={post.content} />

      <div className="mt-7 flex flex-wrap gap-2">
        {post.tags.map((tag) => (
          <span
            key={tag}
            className="rounded-full border border-line px-2.5 py-1 text-[13px] text-muted"
          >
            {tag}
          </span>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap justify-between gap-3 border-t border-line pt-3 text-muted">
        {prev ? (
          <Link href={`/blog/${prev.slug}`} className="hover:text-text">
            Prev: {prev.title}
          </Link>
        ) : (
          <Link href="/blog" className="hover:text-text">
            Back to Posts
          </Link>
        )}

        {next ? (
          <Link href={`/blog/${next.slug}`} className="hover:text-text">
            Next: {next.title}
          </Link>
        ) : (
          <Link href="/blog" className="hover:text-text">
            Back to Posts
          </Link>
        )}
      </div>
      {related.length > 0 && <aside className="mt-9 space-y-2">
        <h2 className="font-semibold">Related writing</h2>
        {related.map(({ item }) => <Link className="block hover:underline" key={item.slug}
          href={`/blog/${item.slug}`}>{item.title}</Link>)}
      </aside>}
    </article>
  );
}