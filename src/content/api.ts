import { fallbackPosts, fallbackSiteSettings } from "./fallback";
import type { Post, SiteSettings } from "./types";

export async function getAllPosts(): Promise<Post[]> {
  return fallbackPosts;
}

export async function getPostBySlug(slug: string): Promise<Post | null> {
  return fallbackPosts.find((post) => post.slug === slug) ?? null;
}

export async function getAllPostSlugs(): Promise<string[]> {
  return fallbackPosts.map((post) => post.slug);
}

export async function getSiteSettings(): Promise<SiteSettings> {
  return fallbackSiteSettings;
}

export type { Post, SiteSettings };
