import { siteConfig } from "@/config/site";

import type { Post, SiteSettings } from "./types";

export const fallbackPosts: Post[] = [
  {
    slug: "building-a-writing-first-blog",
    title: "Building a Writing-First Blog",
    excerpt:
      "How I make a personal blog maintainable like an engineering project rather than a one-off landing page.",
    date: "2026-02-17",
    readTime: "6 min read",
    tags: ["Frontend", "Design System"],
    content: [
      "When I started rebuilding my personal site, I decided to optimize writing flow first instead of motion or visual effects.",
      "That means a disciplined layout: single-column reading width, stable spacing rhythm, and low-noise interfaces.",
      "A blog page should carry content, not compete with it.",
      "I treat title, summary, tags, and publish date as a strict content model so migrating to a CMS later remains straightforward.",
      "Small design tokens and clear constraints help me move faster while keeping quality consistent over time.",
    ],
  },
  {
    slug: "from-backend-to-frontend",
    title: "From Backend to Frontend",
    excerpt:
      "A project-based learning route where each day ships one visible frontend result.",
    date: "2026-02-15",
    readTime: "5 min read",
    tags: ["Learning Log", "Frontend"],
    content: [
      "I used to spend most of my time on APIs and services, and frontend felt like a final polish step.",
      "Building my own site changed that perspective because experience quality is the product itself.",
      "The most effective learning path is solving one real problem at a time: nav today, list cards tomorrow, search the day after.",
      "Short task loops create visible progress and keep motivation stable.",
      "Frontend is not just styling; it is structure, system decisions, and long-term maintainability.",
    ],
  },
  {
    slug: "minimal-ui-notes",
    title: "Minimal UI Notes",
    excerpt:
      "Practical notes on whitespace, text hierarchy, and low-saturation visual systems.",
    date: "2026-02-10",
    readTime: "4 min read",
    tags: ["UI/UX", "Design System"],
    content: [
      "Minimal UI is not deleting elements blindly. It is keeping only what has a clear purpose.",
      "I usually prototype in grayscale first to validate layout and hierarchy before visual decoration.",
      "Body text, headings, and metadata need a clear layer order; once stable, the entire interface becomes calmer.",
      "Reduce unnecessary shadows, borders, and color blocks so attention returns to content and reading rhythm.",
      "This principle works especially well for blogs and documentation surfaces.",
    ],
  },
];

export const fallbackSiteSettings: SiteSettings = {
  title: siteConfig.title,
  description: siteConfig.description,
  aboutIntro: "AI agents · Web3 · Full-stack development",
  aboutParagraphs: [
    "Hi, I’m Skelita Lynn. I also go by 0xApple. I study at South China University of Technology.",
    "I build AI agents and Web3 applications. This is where I share my open-source projects and write about what I learn along the way.",
  ],
};
