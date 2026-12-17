import { z } from "zod";
import type { Post } from "@/content/types";

export const tags = z.array(z.string().trim().min(1).max(40)).max(12);
export const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);
export const sourceUrl = z.url({ protocol: /^https?$/ }).max(3000)
  .refine(value => !new URL(value).username && !new URL(value).password);
const draft = z.object({
  id: z.uuid(), title: z.string().trim().max(160),
  body: z.string().max(120000), tags,
  folder: z.string().max(50), source: sourceUrl.or(z.literal("")),
  slug: slug.or(z.literal("")),
});
const preferences = z.object({
  style: z.string().max(5000), skill: z.string().max(18000),
  examples: z.string().max(24000),
});
export type Draft = z.infer<typeof draft>;
export type Preferences = z.infer<typeof preferences>;
export type Library = {
  revision: number;
  drafts: Draft[];
  folders: string[];
  settings: Preferences;
  published: (Post & { id: string; folder: string; source: string })[];
};
export function emptyLibrary(): Library {
  return {
    revision: 0, drafts: [], folders: [], published: [],
    settings: { style: "面向开发者，以第一人称写清问题、尝试、关键代码与取舍。使用简洁中文，不虚构个人经历。", skill: "", examples: "" },
  };
}

export const mutation = z.discriminatedUnion("action", [
  z.object({ action: z.literal("settings"), settings: preferences }),
  z.object({ action: z.literal("folder"), folder: z.string().trim().min(1).max(50) }),
  z.object({ action: z.literal("save"), draft }),
  z.object({ action: z.literal("delete"), id: z.uuid() }),
  z.object({ action: z.literal("publish"), id: z.uuid(), folder: z.string().min(1), confirmed: z.literal(true) }),
]);
export type Mutation = z.infer<typeof mutation>;
export class StudioError extends Error {}

export function change(current: Library, expected: number, command: Mutation, reserved: string[]) {
  const data = structuredClone(current);
  if (command.action === "publish" && data.published.some(p => p.id === command.id)) return current;
  if (expected !== data.revision) throw new StudioError("内容已有更新，请保留本地修改并刷新页面。");
  data.revision++;
  switch (command.action) {
    case "settings":
      data.settings = command.settings;
      break;
    case "folder":
      if (data.folders.includes(command.folder)) throw new StudioError("文件夹已存在。");
      data.folders.push(command.folder);
      break;
    case "delete":
      data.drafts = data.drafts.filter(d => d.id !== command.id);
      break;
    case "save": {
      const item = command.draft;
      if (item.folder && !data.folders.includes(item.folder)) throw new StudioError("文件夹不存在。");
      if (data.published.some(p => p.id === item.id)) throw new StudioError("文章已发布。");
      data.drafts = [item, ...data.drafts.filter(d => d.id !== item.id)];
      break;
    }
    case "publish": {
      const item = data.drafts.find(d => d.id === command.id);
      if (!item?.title || !item.body.trim()) throw new StudioError("请先保存标题与正文。");
      if (item.folder !== command.folder || !data.folders.includes(command.folder))
        throw new StudioError("请重新选择文件夹并保存。");
      const path = item.slug || "post-" + item.id;
      if (reserved.includes(path) || data.published.some(p => p.slug === path))
        throw new StudioError("文章网址已存在，请修改后再发布。");
      data.published.unshift({
        id: item.id, title: item.title, slug: path, tags: item.tags,
        source: item.source, folder: item.folder, content: item.body,
        excerpt: item.body.replace(/[#*_>`]/g, "").replace(/\s+/g, " ").trim().slice(0, 160),
        date: new Date().toISOString().slice(0, 10),
      });
      data.drafts = data.drafts.filter(d => d.id !== item.id);
    }
  }
  return data;
}
