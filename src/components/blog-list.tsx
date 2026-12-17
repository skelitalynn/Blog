"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { PostSummary } from "@/content/types";

type BlogListProps = {
  posts: readonly PostSummary[];
  index: Record<string, string>;
};

const ALL_TAG = "All";

export function BlogList({ posts, index }: BlogListProps) {
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState(ALL_TAG);

  const tags = useMemo(() => {
    const map = new Map<string, number>();
    for (const post of posts) {
      for (const tag of post.tags) {
        map.set(tag, (map.get(tag) ?? 0) + 1);
      }
    }
    const sorted = [...map.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
    return [{ name: ALL_TAG, count: posts.length }, ...sorted];
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const term = query.trim().toLowerCase();
    return posts.filter(post => (activeTag === ALL_TAG || post.tags.includes(activeTag))
      && (!term || index[post.slug].includes(term)));
  }, [activeTag, posts, query, index]);

  return (
    <>
      <input type="search" aria-label="Search articles" placeholder="Search articles…"
        value={query} onChange={event => setQuery(event.target.value)}
        className="mb-5 w-full rounded-lg border bg-transparent px-3 py-2 text-sm" />
      <div className="mb-4 mt-[-4px] flex flex-wrap gap-2">
        {tags.map((tag) => (
          <button
            key={tag.name}
            type="button"
            aria-pressed={activeTag === tag.name}
            onClick={() => setActiveTag(tag.name)}
            className={`rounded-full border px-2.5 py-1 text-[13px] ${
              activeTag === tag.name
                ? "border-text bg-text text-canvas"
                : "border-line bg-transparent text-muted"
            }`}
          >
            {tag.name} ({tag.count})
          </button>
        ))}
      </div>

      <section>
        {!filteredPosts.length && <p role="status" className="text-muted">No matching articles.</p>}
        {filteredPosts.map((post) => (
          <article key={post.slug} className="mb-3 rounded-[14px] border border-line p-[14px]">
            <h2 className="mb-1 text-[22px] tracking-[-0.015em]">
              <Link href={`/blog/${post.slug}`} className="hover:underline">
                {post.title}
              </Link>
            </h2>
            <div className="mb-2 text-[13px] text-muted">
              {post.date} · {post.tags.join(" · ")}
            </div>
            <p className="m-0 text-muted">{post.excerpt}</p>
          </article>
        ))}
      </section>
    </>
  );
}
