import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { change, emptyLibrary, StudioError, type Library, type Mutation } from "./model";

const key = "studio/library-v1.json";
const local = join(process.cwd(), ".studio", "library.json");
const cloud = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export async function readLibrary(): Promise<{ data: Library; etag?: string }> {
  if (cloud) {
    // Compressed reads may return a weak ETag, which conditional writes reject.
    const result = await get(key, {
      access: "private", useCache: false, headers: { "Accept-Encoding": "identity" },
    });
    if (!result) return { data: emptyLibrary() };
    if (result.statusCode !== 200) throw new Error("Unexpected storage response");
    return { data: await new Response(result.stream).json(), etag: result.blob.etag };
  }
  if (process.env.VERCEL) return { data: emptyLibrary() };
  try {
    return { data: JSON.parse(await readFile(local, "utf8")) };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { data: emptyLibrary() };
    throw error;
  }
}

async function commit(expected: number, command: Mutation, reserved: string[]) {
  const { data, etag } = await readLibrary();
  const next = change(data, expected, command, reserved);
  if (next === data) return next;
  const json = JSON.stringify(next);
  if (Buffer.byteLength(json) > 3500000) throw new StudioError("存储已接近单文件限制，请先导出并清理草稿。");
  if (cloud) {
    try {
      await put(key, json, {
        access: "private", contentType: "application/json",
        addRandomSuffix: false, allowOverwrite: Boolean(etag), ifMatch: etag,
      });
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError) throw new StudioError("内容已更新，请刷新后重试。");
      throw error;
    }
  } else {
    if (process.env.VERCEL) throw new StudioError("未配置私人存储。");
    await mkdir(join(process.cwd(), ".studio"), { recursive: true, mode: 0o700 });
    const temp = local + "." + crypto.randomUUID();
    await writeFile(temp, json, { mode: 0o600 });
    await rename(temp, local);
  }
  return next;
}

// Local writes share one Node process. Production also checks the remote ETag.
let writes = Promise.resolve();
export function save(expected: number, command: Mutation, reserved: string[]) {
  const result = writes.then(() => commit(expected, command, reserved));
  writes = result.then(() => undefined, () => undefined);
  return result;
}
