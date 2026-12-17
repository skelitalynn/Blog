import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  change,
  emptyLibrary,
  StudioError,
  type Library,
  type Mutation,
} from "./model";

const cloud = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export function privateFile<T>(name: "library" | "password", initial: () => T) {
  const key = `studio/${name}-v1.json`;
  const local = join(process.cwd(), ".studio", name + ".json");
  async function read(): Promise<{ data: T; etag?: string }> {
    if (cloud) {
      // Compressed reads may return a weak ETag, which conditional writes reject.
      const result = await get(key, {
        access: "private",
        useCache: false,
        headers: { "Accept-Encoding": "identity" },
      });
      if (!result) return { data: initial() };
      if (result.statusCode !== 200)
        throw new Error("Unexpected storage response");
      return {
        data: await new Response(result.stream).json(),
        etag: result.blob.etag,
      };
    }
    if (process.env.VERCEL) return { data: initial() };
    try {
      return { data: JSON.parse(await readFile(local, "utf8")) };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT")
        return { data: initial() };
      throw error;
    }
  }

  async function write(next: T, etag?: string) {
    const json = JSON.stringify(next);
    if (Buffer.byteLength(json) > 3500000)
      throw new StudioError("存储已接近单文件限制，请先导出并清理草稿。");
    if (cloud) {
      try {
        await put(key, json, {
          access: "private",
          contentType: "application/json",
          addRandomSuffix: false,
          allowOverwrite: Boolean(etag),
          ifMatch: etag,
        });
      } catch (error) {
        if (error instanceof BlobPreconditionFailedError)
          throw new StudioError("内容已更新，请刷新后重试。");
        throw error;
      }
    } else {
      if (process.env.VERCEL) throw new StudioError("未配置私人存储。");
      await mkdir(join(process.cwd(), ".studio"), {
        recursive: true,
        mode: 0o700,
      });
      const temp = local + "." + crypto.randomUUID();
      await writeFile(temp, json, { mode: 0o600 });
      await rename(temp, local);
    }
  }

  // Serialize writes within a process. Blob also checks the ETag across instances.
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
  return { read, update };
}

const library = privateFile<Library>("library", emptyLibrary);
export const readLibrary = library.read;
export function save(expected: number, command: Mutation, reserved: string[]) {
  return library.update((data) => change(data, expected, command, reserved));
}
