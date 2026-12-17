import { z } from "zod";
import type { Post } from "@/content/types";

export const tags = z.array(z.string().trim().min(1).max(40)).max(12);
export const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(100);
export const sourceUrl = z
  .url({ protocol: /^https?$/ })
  .max(3000)
  .refine((value) => URL.canParse(value) && !new URL(value).username && !new URL(value).password);
export const draft = z.object({
  id: z.uuid(),
  title: z.string().trim().max(160),
  body: z.string().max(120000),
  tags,
  folder: z.string().max(50),
  source: sourceUrl.or(z.literal("")),
  slug: slug.or(z.literal("")),
});
export const preferences = z.object({
  style: z.string().max(5000),
  skill: z.string().max(18000),
  examples: z.string().max(24000),
});
export type Draft = z.infer<typeof draft>;
export type Preferences = z.infer<typeof preferences>;
export type Library = {
  revision: number;
  // Includes withdrawn articles so a subsequent publication keeps its URL.
  paths?: Record<string, string>;
  drafts: Draft[];
  folders: string[];
  settings: Preferences;
  published: (Post & { id: string; folder: string; source: string })[];
};
export function emptyLibrary(): Library {
  return {
    revision: 0,
    drafts: [],
    folders: [],
    published: [],
    settings: {
      style: "面向开发者，以第一人称写清问题、尝试、关键代码与取舍。使用简洁中文，不虚构个人经历。",
      skill: "",
      examples: "",
    },
  };
}

const folderName = z.string().trim().min(1).max(50);
export const mutation = z.discriminatedUnion("action", [
  z.object({ action: z.literal("settings"), settings: preferences }),
  z.object({ action: z.literal("folder"), folder: z.string().trim().min(1).max(50) }),
  z.object({ action: z.literal("save"), draft }),
  z.object({ action: z.enum(["delete", "withdraw"]), id: z.uuid(), confirmed: z.literal(true) }),
  z.object({ action: z.literal("rename"), folder: folderName, name: folderName }),
  z.object({ action: z.literal("removeFolder"), folder: folderName }),
  z.object({ action: z.literal("move"), id: z.uuid(), folder: folderName }),
  z.object({
    action: z.literal("publish"),
    id: z.uuid(),
    folder: z.string().min(1),
    confirmed: z.literal(true),
  }),
]);
export type Mutation = z.infer<typeof mutation>;
export class StudioError extends Error {}

export function editable(p: Library["published"][number]): Draft {
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    body: [p.content].flat().join("\n\n"),
    tags: p.tags,
    folder: p.folder,
    source: p.source,
  };
}

export function change(current: Library, expected: number, command: Mutation, reserved: string[]) {
  const data = structuredClone(current);
  const all = [...data.published, ...data.drafts];
  const id = "id" in command ? command.id : "";
  const live = data.published.find((p) => p.id === id);
  const pending = data.drafts.find((d) => d.id === id);
  if (command.action === "publish" && live && !pending) return current;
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
    case "rename":
    case "removeFolder": {
      const i = data.folders.indexOf(command.folder);
      if (i < 0) throw new StudioError("文件夹不存在。");
      const members = all.filter((p) => p.folder === command.folder);
      if (command.action === "removeFolder") {
        if (members.length) throw new StudioError("请先移走文件夹内的全部文章。");
        data.folders.splice(i, 1);
      } else {
        if (data.folders.includes(command.name)) throw new StudioError("文件夹已存在。");
        data.folders[i] = command.name;
        members.forEach((p) => (p.folder = command.name));
      }
      break;
    }
    case "move":
      if (!data.folders.includes(command.folder) || (!live && !pending))
        throw new StudioError("文章或目录不存在。");
      all.filter((p) => p.id === id).forEach((p) => (p.folder = command.folder));
      break;
    case "withdraw":
      if (!live) throw new StudioError("该文章已撤回。");
      if (!pending) data.drafts.unshift(editable(live));
      data.paths = { ...data.paths, [id]: live.slug };
      data.published = data.published.filter((p) => p.id !== id);
      break;
    case "delete":
      if (!pending && !live) throw new StudioError("文章不存在。");
      if (data.paths) delete data.paths[id];
      data.published = data.published.filter((p) => p.id !== id);
      data.drafts = data.drafts.filter((d) => d.id !== command.id);
      break;
    case "save": {
      const item = command.draft;
      if (item.folder && !data.folders.includes(item.folder)) throw new StudioError("文件夹不存在。");
      const fixed = data.paths?.[item.id] || data.published.find((p) => p.id === item.id)?.slug;
      if (fixed && fixed !== item.slug) throw new StudioError("已发布文章的网址不可更改。");
      data.drafts = [item, ...data.drafts.filter((d) => d.id !== item.id)];
      break;
    }
    case "publish": {
      const item = data.drafts.find((d) => d.id === command.id);
      if (!item?.title || !item.body.trim()) throw new StudioError("请先保存标题与正文。");
      if (item.folder !== command.folder || !data.folders.includes(command.folder))
        throw new StudioError("请重新选择文件夹并保存。");
      const path = item.slug || "post-" + item.id;
      if (
        reserved.includes(path) ||
        data.published.some((p) => p.id !== id && p.slug === path) ||
        Object.entries(data.paths ?? {}).some(([other, url]) => other !== id && url === path)
      )
        throw new StudioError("文章网址已存在，请修改后再发布。");
      data.paths = { ...data.paths, [id]: path };
      data.published = data.published.filter((p) => p.id !== id);
      data.published.unshift({
        id: item.id,
        title: item.title,
        slug: path,
        tags: item.tags,
        source: item.source,
        folder: item.folder,
        content: item.body,
        excerpt: item.body
          .replace(/[#*_>`]/g, "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 160),
        date: live?.date ?? new Date().toISOString().slice(0, 10),
      });
      data.drafts = data.drafts.filter((d) => d.id !== item.id);
    }
  }
  return data;
}
