
import { BlogList } from "@/components/blog-list";
import { pageMetadata } from "@/config/metadata";
import { getAllPosts } from "@/content/api";

export const metadata = pageMetadata("/blog", "Posts", "Technical articles by Skelita Lynn, organized by topic.");

export default function BlogPage() {
  const postsPromise = getAllPosts();

  return <BlogPageContent postsPromise={postsPromise} />;
}

async function BlogPageContent({
  postsPromise,
}: {
  postsPromise: ReturnType<typeof getAllPosts>;
}) {
  const posts = await postsPromise;

  return (
    <div className="pb-10 pt-5">
      <h1 className="mb-4 text-[32px] tracking-[-0.02em]">Posts</h1>

      <BlogList posts={posts} />
    </div>
  );
}
