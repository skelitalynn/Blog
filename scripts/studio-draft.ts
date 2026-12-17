// Codex can prepare a writing brief or submit a new private draft. No publish command.
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { importSource } from "../src/studio/fetch";
import { mutation, sourceUrl, StudioError } from "../src/studio/model";
import { readLibrary, save } from "../src/studio/storage";
import { parseArticle, writingInput } from "../src/studio/write";

async function main() {
  const [action, raw, file] = process.argv.slice(2);
  if (!["prepare", "save"].includes(action) || !raw || (action === "save" && !file)) {
    throw new StudioError("Expected prepare <url> or save <url> <private-markdown-file>");
  }
  const source = sourceUrl.parse(raw);
  if (!process.env.BLOB_READ_WRITE_TOKEN && process.env.STUDIO_LOCAL !== "1")
    throw new StudioError("Private storage not connected. Use STUDIO_LOCAL=1 only for local tests.");
  const { data } = await readLibrary();
  if (action === "prepare") {
    const { text } = await importSource(source);
    console.log(JSON.stringify(writingInput(source, text, data.settings)));
    return;
  }
  const article = parseArticle(await readFile(file, "utf8"));
  if (data.drafts.some(d => d.source === source && d.title === article.title && d.body === article.body)) {
    console.log("Identical private draft already saved.");
    return;
  }
  const command = mutation.parse({
    action: "save", draft: { ...article, source, id: randomUUID(), slug: "", tags: [], folder: "" },
  });
  await save(data.revision, command, []);
  console.log("Private draft saved. Review it in /studio.");
}
main().catch(error => {
  console.error(error instanceof StudioError ? error.message : "Studio operation failed. Check your link, article and storage connection.");
  process.exitCode = 1;
});
