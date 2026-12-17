import { Markdown } from "./markdown";
import type { Post } from "@/content/types";

export function PostBody({ content }: Pick<Post, "content">) {
  if (typeof content === "string") return <Markdown body={content} />;
  return (
    <div className="max-w-[680px] space-y-3 leading-[1.72]">
      {content.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
    </div>
  );
}
