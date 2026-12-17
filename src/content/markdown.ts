import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import { slug, tags } from "@/studio/model";
import type { Post } from "./types";

const header = z.object({
  title: z.string().trim().min(1), date: z.iso.date(),
  excerpt: z.string().trim().min(1), tags: tags.default([]),
}).strict();

export function markdownPost(name: string, raw: string): Post {
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]+)$/.exec(raw.replace(/\r\n/g, "\n"));
  if (!match || !match[2].trim()) throw new Error("Invalid Markdown article: " + name);
  const meta = header.parse(parse(match[1], { maxAliasCount: 0 }));
  return { ...meta, slug: slug.parse(name.replace(/\.md$/, "")), content: match[2].trim() };
}

export async function markdownPosts() {
  const dir = join(process.cwd(), "content/posts");
  const files = await readdir(dir).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  return Promise.all(files.filter(f => f.endsWith(".md")).map(async file =>
    markdownPost(file, await readFile(join(dir, file), "utf8"))));
}
