import { change, emptyLibrary, StudioError, type Library, type Mutation } from "./model";
import { Conflict, hash, privateFile, readBytes, writeBytes } from "./files";
import { imageData, pictures } from "./assets";

type Ref = { key: string; sha: string; folder: string; images: string[] };
type Index = {
  schema: 2;
  revision: number;
  folders: { id: string; name: string }[];
  settings: Ref;
  drafts: Record<string, Ref>;
  published: Record<string, Ref>;
  paths?: Record<string, string>;
  changed: Record<string, number>;
};
type Root = (Library | Index) & { frozen?: boolean };
export const root = privateFile<Root>("library", emptyLibrary);
const indexed = (x: Root): x is Index & { frozen?: boolean } => "schema" in x && x.schema === 2;
async function object<T>(ref: Ref): Promise<T> {
  const result = await readBytes(ref.key);
  if (!result || hash(result.bytes) !== ref.sha) throw new StudioError("版本缺失或校验失败 " + ref.key);
  return JSON.parse(result.bytes.toString());
}
async function expand(index: Index, publicOnly = false): Promise<Library> {
  async function load<T extends { folder: string }>(refs: Record<string, Ref>) {
    return Promise.all(
      Object.values(refs).map(async (ref) => {
        const value = await object<T>(ref);
        const folder = index.folders.find((f) => f.id === ref.folder)?.name;
        if (ref.folder && !folder) throw new StudioError("文件夹引用无效。");
        return { ...value, folder: folder ?? "" };
      }),
    );
  }
  return {
    revision: index.revision,
    folders: index.folders.map((f) => f.name),
    paths: index.paths,
    settings: publicOnly ? emptyLibrary().settings : await object(index.settings),
    drafts: publicOnly ? [] : await load(index.drafts),
    published: await load(index.published),
  };
}
async function pack(data: Library, previous?: Index): Promise<Index> {
  const folders = data.folders.map((name, i) => ({
    name,
    id:
      previous?.folders.find((f) => f.name === name)?.id ??
      (previous?.folders.length === data.folders.length ? previous.folders[i].id : crypto.randomUUID()),
  }));
  async function store(prefix: string, value: unknown, old?: Ref, folder = "", body = "") {
    const bytes = Buffer.from(JSON.stringify(value)),
      sha = hash(bytes);
    const folderId = folders.find((f) => f.name === folder)?.id ?? "";
    if (folder && !folderId) throw new StudioError("找不到文件夹。");
    if (old?.sha === sha) return { ...old, folder: folderId };
    const images = pictures(body).managed;
    for (const id of images) await imageData(id);
    const key = prefix + "/" + crypto.randomUUID() + ".json";
    await writeBytes(key, bytes);
    return { key, sha, folder: folderId, images };
  }
  async function records(kind: "drafts" | "published") {
    const refs: Record<string, Ref> = {};
    for (const item of data[kind]) {
      if (refs[item.id]) throw new StudioError("文章 ID 重复。");
      const { folder, ...value } = item;
      const body = "body" in item ? item.body : [item.content].flat().join("\n\n");
      refs[item.id] = await store("articles/" + item.id, value, previous?.[kind][item.id], folder, body);
    }
    return refs;
  }
  return {
    schema: 2,
    revision: data.revision,
    folders,
    paths: data.paths,
    changed: { ...previous?.changed },
    settings: await store("settings", data.settings, previous?.settings),
    drafts: await records("drafts"),
    published: await records("published"),
  };
}
export async function readLibrary(publicOnly = false) {
  const { data, etag } = await root.read();
  if (indexed(data)) return { data: await expand(data, publicOnly), exists: !!etag };
  const library = { ...data };
  delete library.frozen;
  return { data: library, exists: !!etag };
}
export async function publicImage(id: string) {
  const { data } = await root.read();
  return indexed(data)
    ? Object.values(data.published).some((r) => r.images.includes(id))
    : data.published.some((p) => pictures([p.content].flat().join("\n\n")).managed.includes(id));
}

export async function save(expected: number, command: Mutation, reserved: string[]) {
  for (let attempt = 0; ; attempt++) {
    try {
      let committed: Library | undefined;
      const result = await root.update(async (current) => {
        if (current.frozen) throw new StudioError("正在备份迁移，请稍后再保存。");
        if (!indexed(current)) {
          const next = change(current, expected, command, reserved);
          committed = next;
          if (current.revision !== 0) {
            if (command.action === "save")
              for (const id of pictures(command.draft.body).managed) await imageData(id);
            return next;
          }
          const first = await pack(next);
          if (command.action === "save") first.changed[command.draft.id] = next.revision;
          return first;
        }
        const id = command.action === "save" ? command.draft.id : "id" in command ? command.id : "";
        const data = await expand(current);
        // Rebase independent article writes. Never rebase a stale edit of the same article.
        const safe = id && expected <= data.revision && (current.changed[id] ?? 0) <= expected;
        const next = change(data, safe ? data.revision : expected, command, reserved);
        committed = next;
        if (next === data) return current;
        const index = await pack(next, current);
        if (id) index.changed[id] = next.revision;
        if (command.action === "rename") {
          for (const p of [...data.drafts, ...data.published])
            if (p.folder === command.folder) index.changed[p.id] = next.revision;
        }
        return index;
      });
      return committed ?? (indexed(result) ? expand(result) : result);
    } catch (e) {
      if (!(e instanceof Conflict) || attempt >= 3) throw e;
      await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
    }
  }
}

export async function freeze(frozen: boolean) {
  await root.update((data) => ({ ...data, frozen }));
}
export async function switchFormat(target: 1 | 2) {
  await root.update(async (current) => {
    if (!current.frozen) throw new StudioError("请先冻结写入。");
    if (indexed(current) === (target === 2)) return current;
    if (indexed(current)) {
      const restored = await expand(current);
      if (
        [...Object.values(current.drafts), ...Object.values(current.published)].some(
          (ref) => ref.images.length,
        ) ||
        restored.drafts.some((d) => restored.published.some((p) => p.id === d.id)) ||
        Object.keys(restored.paths ?? {}).length
      )
        throw new StudioError("旧版无法保留修订或锁定网址，请保持只读。");
      return { ...restored, frozen: true };
    }
    const { frozen, ...before } = current;
    const index = await pack(before);
    const { isDeepStrictEqual } = await import("node:util");
    const after = await expand(index);
    if (!isDeepStrictEqual(before, JSON.parse(JSON.stringify(after))))
      throw new StudioError("迁移校验不一致，保留原库。");
    for (const item of [...before.drafts, ...before.published]) index.changed[item.id] = before.revision;
    return { ...index, frozen };
  });
}

export async function collectUnused() {
  const { contentObjects, removeObject } = await import("./files");
  const { imagePath } = await import("./assets");
  const { data, etag } = await root.read();
  if (!data.frozen || !indexed(data)) throw new StudioError("清理前请先冻结新版存储。");
  const keep = new Set([data.settings.key]);
  for (const ref of [...Object.values(data.drafts), ...Object.values(data.published)]) {
    keep.add(ref.key);
    ref.images.forEach((id) => keep.add(imagePath(id)));
  }
  const cutoff = Date.now() - 7 * 86400000;
  for await (const item of contentObjects()) {
    if (item.time >= cutoff || keep.has(item.name)) continue;
    if ((await root.read()).etag !== etag) throw new StudioError("索引已变化，停止清理。");
    await removeObject(item.name);
  }
}
