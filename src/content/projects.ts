import type { Project } from "./types";

export const projects = [
  {
    name: "BiliSub",
    id: "bilisub",
    summary: "A Chrome extension that saves Bilibili subtitles as plain text for a single video or an entire series.",
    tags: ["JavaScript", "Chrome Manifest V3"],
    repository: "https://github.com/skelitalynn/BiliSub",
  },
  {
    name: "wpKnowledge",
    id: "wpknowledge",
    summary: "A shared Git repository where we keep research notes, reviewed findings, and the evidence behind them.",
    tags: ["Markdown", "Git"],
    repository: "https://github.com/linlisWorkTeam/wpKnowledge",
  },
  {
    name: "0xApple’s Blog",
    id: "blog",
    summary: "The source code for this blog and the Markdown editor I use to write and publish posts.",
    tags: ["Next.js", "TypeScript", "Tailwind CSS"],
    repository: "https://github.com/skelitalynn/Blog",
  },
] satisfies Project[];
