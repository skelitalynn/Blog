import { get, put, del, BlobPreconditionFailedError } from "@vercel/blob";
import { mkdir, readFile, rename, writeFile, rm, open } from "node:fs/promises";
import { dirname, join } from "node:path";
import { createHash } from "node:crypto";
import { StudioError } from "./model";

const cloud = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const local = (name: string) => join(process.cwd(), ".studio", name + ".json");
const key = (name: string) => "studio/" + name + (name.includes("/") ? "" : "-v1.json");
export const hash = (data: Uint8Array | string) => createHash("sha256").update(data).digest("hex");
export class Conflict extends StudioError {
  constructor() {
    super("内容已更新，请保留本地修改并刷新页面。");
  }
}
export async function readBytes(name: string) {
  if (cloud) {
    const result = await get(key(name), {
      access: "private",
      useCache: false,
      headers: { "Accept-Encoding": "identity" },
    });
    if (!result) return;
    if (result.statusCode !== 200) throw new Error("Storage read failed");
    return { bytes: Buffer.from(await new Response(result.stream).arrayBuffer()), etag: result.blob.etag };
  }
  if (process.env.VERCEL) return;
  try {
    const bytes = await readFile(local(name));
    return { bytes, etag: hash(bytes) };
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
}

export async function writeBytes(name: string, bytes: Buffer, etag?: string) {
  if (bytes.length > 3500000) throw new StudioError("单文件过大，请缩小后重试。");
  if (cloud) {
    try {
      await put(key(name), bytes, {
        access: "private",
        contentType: name.endsWith(".webp") ? "image/webp" : "application/json",
        addRandomSuffix: false,
        allowOverwrite: !!etag,
        ifMatch: etag,
      });
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError) throw new Conflict();
      throw e;
    }
    return;
  }
  if (process.env.VERCEL) throw new StudioError("未配置私人存储。");
  const path = local(name),
    temp = path + "." + crypto.randomUUID();
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  const lock = await open(path + ".lock", "wx", 0o600).catch((e) => {
    if (e.code === "EEXIST") throw new Conflict();
    throw e;
  });
  try {
    if ((await readBytes(name))?.etag !== etag) throw new Conflict();
    await writeFile(temp, bytes, { mode: 0o600 });
    await rename(temp, path);
  } finally {
    await lock.close();
    await rm(path + ".lock");
    await rm(temp, { force: true });
  }
}
export async function removeObject(path: string) {
  if (!/^(articles|images|settings)\//.test(path)) throw new Error("Unexpected object");
  if (cloud) await del(key(path));
  else await rm(local(path), { force: true });
}

export function privateFile<T>(name: string, initial: () => T) {
  async function read(): Promise<{ data: T; etag?: string }> {
    const result = await readBytes(name);
    return result ? { data: JSON.parse(result.bytes.toString()), etag: result.etag } : { data: initial() };
  }
  const write = (next: T, etag?: string) => writeBytes(name, Buffer.from(JSON.stringify(next)), etag);
  let writes = Promise.resolve();
  function update(transform: (previous: T) => T | Promise<T>) {
    const result = writes.then(async () => {
      const { data, etag } = await read();
      const next = await transform(data);
      if (next !== data) await write(next, etag);
      return next;
    });
    writes = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
  return { read, write, update };
}

// Only enumerate content objects. Never list credentials or operator backups.
export async function* contentObjects() {
  for (const prefix of ["articles/", "settings/", "images/"]) {
    if (cloud) {
      const { list } = await import("@vercel/blob");
      let cursor: string | undefined;
      do {
        const page = await list({ prefix: "studio/" + prefix, cursor });
        for (const item of page.blobs)
          yield { name: item.pathname.slice(7), time: item.uploadedAt.getTime() };
        cursor = page.cursor;
      } while (cursor);
    } else {
      const { readdir, stat } = await import("node:fs/promises");
      const dir = join(process.cwd(), ".studio", prefix);
      const paths = await readdir(dir, { recursive: true }).catch((e) => {
        if (e.code === "ENOENT") return [];
        throw e;
      });
      for (const file of paths) {
        if (!file.endsWith(".json")) continue;
        const name = prefix + file.slice(0, -5).replaceAll("\\", "/");
        yield { name, time: (await stat(local(name))).mtimeMs };
      }
    }
  }
}
