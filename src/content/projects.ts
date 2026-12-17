import type { Project } from "./types";

export const projects = [
  {
    name: "BiliSub",
    year: "2026",
    summary: "A Chrome extension for saving Bilibili subtitles as plain text, one video or a whole series at a time.",
    stack: ["JavaScript", "Chrome Manifest V3"],
    repository: "https://github.com/skelitalynn/BiliSub",
  },
  {
    name: "wpKnowledge",
    year: "2026",
    summary: "A shared knowledge base that keeps research notes, reviewed findings and their supporting evidence together in Git.",
    stack: ["Markdown", "Git"],
    repository: "https://github.com/linlisWorkTeam/wpKnowledge",
  },
  {
    name: "0xApple’s Blog",
    year: "2026",
    summary: "The source for this site, including the writing archive, tag filters and RSS feed.",
    stack: ["Next.js", "TypeScript", "Tailwind CSS"],
    repository: "https://github.com/skelitalynn/Blog",
  },
] satisfies Project[];
