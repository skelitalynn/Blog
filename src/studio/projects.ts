import { z } from "zod";
import { projects } from "@/content/projects";
import type { ProjectCatalog } from "@/content/types";
import { Conflict, privateFile } from "./files";
import { sourceUrl, StudioError, tags } from "./model";

const catalog = privateFile<ProjectCatalog>("projects", () => ({
  revision: 0,
  items: projects,
  featured: projects.slice(0, 3).map((p) => p.id),
}));

export async function readProjects() {
  return (await catalog.read()).data;
}

const id = z.string().min(1).max(64);
const operation = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("saveProject"),
    id: id.optional(),
    name: z.string().trim().min(1).max(60),
    repository: sourceUrl,
    summary: z.string().trim().min(1).max(400),
    tags: tags.min(1),
  }),
  z.object({ action: z.literal("deleteProject"), id }),
  z.object({ action: z.literal("featureProjects"), ids: z.array(id).max(3) }),
]);

export function updateProjects(previous: ProjectCatalog, input: unknown): ProjectCatalog {
  const { revision } = z.object({ revision: z.number().int().nonnegative() }).parse(input);
  if (revision !== previous.revision) throw new Conflict();
  const command = operation.parse(input);
  let { items, featured } = previous;
  const exists = (key: string) => items.some((p) => p.id === key);
  if (command.action === "featureProjects") {
    if (
      command.ids.length !== Math.min(items.length, 3) ||
      new Set(command.ids).size !== command.ids.length ||
      !command.ids.every(exists)
    )
      throw new StudioError("请重新选择精选项目。");
    featured = command.ids;
  } else {
    if (command.id !== undefined && !exists(command.id)) throw new Conflict();
    if (command.action === "deleteProject") {
      items = items.filter((p) => p.id !== command.id);
    } else {
      const { name, repository, summary } = command;
      const link = (value: string) => new URL(value).href.replace(/\/$/, "");
      if (items.some((p) => p.id !== command.id && link(p.repository) === link(repository)))
        throw new StudioError("这个项目链接已存在。");
      const next = {
        id: command.id ?? crypto.randomUUID(),
        name,
        repository,
        summary,
        tags: [...new Set(command.tags)],
      };
      items = command.id ? items.map((p) => (p.id === command.id ? next : p)) : [next, ...items];
    }
    featured = [...new Set([...featured.filter(exists), ...items.map((p) => p.id)])].slice(0, 3);
  }
  return { items, featured, revision: revision + 1 };
}

export function saveProjects(input: unknown) {
  return catalog.update((previous) => updateProjects(previous, input));
}
