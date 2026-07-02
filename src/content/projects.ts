import type { Project } from "./types";

export const projects = [
  {
    name: "Arc Notes",
    year: "2025",
    summary: "A writing-first dashboard with markdown blocks and searchable archives.",
    stack: ["Next.js", "Sanity", "Vercel"],
  },
  {
    name: "Studio Ledger",
    year: "2024",
    summary: "A minimal ops panel for independent creators and small product teams.",
    stack: ["TypeScript", "Postgres", "Tailwind CSS"],
  },
] satisfies Project[];
