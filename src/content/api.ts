import { cache } from "react";

import { readLibrary } from "@/studio/storage";
import { fallbackPosts, fallbackSiteSettings } from "./fallback";
import { markdownPosts } from "./markdown";
import { projects } from "./projects";
import type { Post, PostSummary, Project, SiteSettings } from "./types";

export const bundledPosts = cache(async () => [...await markdownPosts(), ...fallbackPosts]);

const published = cache(async (): Promise<Post[]> => {
  const { data } = await readLibrary(true);
  return data.published.map(({ slug, title, excerpt, date, tags, content }) =>
    ({ slug, title, excerpt, date, tags, content }));
});

export const publicPosts = cache(async () => {
  const posts = [...await published(), ...await bundledPosts()];
  if (new Set(posts.map(p => p.slug)).size !== posts.length) throw new Error("Duplicate article slug");
  return posts.sort((a, b) => b.date.localeCompare(a.date));
});

export async function getAllPosts(): Promise<PostSummary[]> {
  return (await publicPosts()).map(({ slug, title, excerpt, date, tags, readTime }) =>
    ({ slug, title, excerpt, date, tags, readTime }));
}

export async function getProjects(): Promise<Project[]> {
  return projects;
}

export async function getPostBySlug(slug: string): Promise<Post | null> {
  return (await publicPosts()).find(post => post.slug === slug) ?? null;
}

export async function getSiteSettings(): Promise<SiteSettings> {
  return fallbackSiteSettings;
}

export type { Post, SiteSettings };
