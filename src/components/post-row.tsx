import Link from "next/link";
import type { PostSummary } from "@/content/types";

export function PostRow({post, shortDate = false}: {post: PostSummary; shortDate?: boolean}) {
  return <li>
    <Link className="post-row" href={`/blog/${post.slug}`}>
      <span>{post.title}</span>
      <time dateTime={post.date}>{shortDate ? post.date.slice(5) : post.date}</time>
    </Link>
  </li>;
}
