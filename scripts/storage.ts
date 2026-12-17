import { readFile, writeFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { resolve, sep } from "node:path";
import { archive, verifyArchive } from "../src/studio/backup";
import { collectUnused, freeze, readLibrary, root, switchFormat } from "../src/studio/storage";
import { readBytes, writeBytes, hash } from "../src/studio/files";
import { StudioError } from "../src/studio/model";

async function main() {
  const [op, path] = process.argv.slice(2);
  if (op === "verify") {
    verifyArchive(await readFile(path));
    console.log("ZIP 校验通过。");
    return;
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN && process.env.STUDIO_LOCAL !== "1")
    throw new StudioError("未连接存储。");
  if (op === "resume") await freeze(false);
  else if (op === "migrate" || op === "rollback" || op === "clean") {
    if (!path || resolve(path).startsWith(process.cwd() + sep))
      throw new StudioError("请指定仓库外新的私有备份路径。");
    await freeze(true);
    const before = (await readLibrary()).data;
    const bytes = Buffer.from(await new Response(archive(before)).arrayBuffer());
    await writeFile(path, bytes, { flag: "wx", mode: 0o600 });
    verifyArchive(await readFile(path), before);
    if (op === "migrate" && !("schema" in (await root.read()).data)) {
      const snapshot = Buffer.from(JSON.stringify(before));
      const path = "backups/library-v1-" + hash(snapshot) + ".json";
      if (!(await readBytes(path))) await writeBytes(path, snapshot);
      if (!(await readBytes(path))?.bytes.equals(snapshot)) throw new StudioError("原库副本校验失败。");
    }
    if (op === "clean") await collectUnused();
    else await switchFormat(op === "migrate" ? 2 : 1);
    const after = (await readLibrary()).data;
    if (!isDeepStrictEqual(JSON.parse(JSON.stringify(before)), JSON.parse(JSON.stringify(after))))
      throw new StudioError("切换后数据不一致。");
    console.log("ZIP 与原库、切换后内容一致。仍处于只读状态。");
  } else if (op !== "status") throw new StudioError("使用 status、migrate、rollback、resume 或 verify");
  const { data } = await root.read();
  console.log({
    format: "schema" in data ? data.schema : 1,
    frozen: !!data.frozen,
    drafts: Object.keys(data.drafts).length,
    published: Object.keys(data.published).length,
  });
}
main().catch((e) => {
  console.error(e instanceof StudioError ? e.message : "操作失败，请检查存储、备份文件和冻结状态。");
  process.exitCode = 1;
});
