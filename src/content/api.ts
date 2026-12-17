import { fallbackPosts, fallbackSiteSettings } from "./fallback";
import { projects } from "./projects";
import type { Post, PostSummary, Project, SiteSettings } from "./types";

export async function getAllPosts(): Promise<PostSummary[]> {
  return fallbackPosts.map(({ slug, title, excerpt, date, tags, readTime }) => ({
    slug, title, excerpt, date, tags, readTime,
  }));
}

export async function getProjects(): Promise<Project[]> {
  return projects;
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
