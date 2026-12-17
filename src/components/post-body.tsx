import { Markdown } from "./markdown";
import type { Post } from "@/content/types";

export function PostBody({ content }: Pick<Post, "content">) {
  if (typeof content === "string") return <Markdown body={content} />;
  return (
    <div className="space-y-5">
      {content.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
    </div>
  );
}
