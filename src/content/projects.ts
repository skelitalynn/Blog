import type { Project } from "./types";

export const projects = [
  {
    name: "BiliSub",
    year: "2026",
    wordmark: { src: "/projects/bilisub.webp", width: 166, height: 72 },
    summary: "A Chrome extension that saves Bilibili subtitles as plain text for a single video or an entire series.",
    stack: ["JavaScript", "Chrome Manifest V3"],
    repository: "https://github.com/skelitalynn/BiliSub",
  },
  {
    name: "wpKnowledge",
    year: "2026",
    wordmark: { src: "/projects/wpknowledge.webp", width: 166, height: 72 },
    summary: "A shared Git repository where we keep research notes, reviewed findings, and the evidence behind them.",
    stack: ["Markdown", "Git"],
    repository: "https://github.com/linlisWorkTeam/wpKnowledge",
  },
  {
    name: "0xApple’s Blog",
    year: "2026",
    wordmark: { src: "/projects/blog.webp", width: 166, height: 72 },
    summary: "The source code for this blog and the Markdown editor I use to write and publish posts.",
    stack: ["Next.js", "TypeScript", "Tailwind CSS"],
    repository: "https://github.com/skelitalynn/Blog",
  },
] satisfies Project[];
