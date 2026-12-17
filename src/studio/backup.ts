import { Zip, ZipDeflate, unzipSync } from "fflate";
import { stringify } from "yaml";
import { isDeepStrictEqual } from "node:util";
import { fallbackPosts } from "@/content/fallback";
import { markdownPosts } from "@/content/markdown";
import { hash } from "./files";
import { imageData, pictures } from "./assets";
import { draft, preferences, StudioError, type Library } from "./model";

function snapshot(data: Library): Library {
  // Explicit allowlist. The account, sessions and deployment config never enter the archive.
  return JSON.parse(
    JSON.stringify({
      revision: data.revision,
      folders: data.folders,
      paths: data.paths,
      settings: preferences.parse(data.settings),
      drafts: data.drafts.map((d) => draft.parse(d)),
      published: data.published.map(({ id, title, slug, tags, folder, source, content, excerpt, date }) => ({
        id,
        title,
        slug,
        tags,
        folder,
        source,
        content,
        excerpt,
        date,
      })),
    }),
  );
}
async function entries(data: Library) {
  const files = new Map<string, Buffer>();
  files.set("private/library.json", Buffer.from(JSON.stringify(data)));
  const images = new Set<string>();
  const articles = [];
  for (const [kind, posts] of [
    ["legacy", fallbackPosts],
    ["repository", await markdownPosts()],
    ["published", data.published],
    ["drafts", data.drafts],
  ] as const) {
    for (const post of posts) {
      const body = "body" in post ? post.body : [post.content].flat().join("\n\n");
      const { managed, external } = pictures(body);
      managed.forEach((id) => images.add(id));
      const name = "id" in post ? post.id : post.slug;
      const path = (kind === "drafts" ? "private/" : "") + kind + "/" + name + ".md";
      const meta = { ...post, body: undefined, content: undefined };
      if (files.has(path)) throw new StudioError("重复文件 " + path);
      files.set(path, Buffer.from("---\n" + stringify(meta) + "---\n" + body));
      articles.push({ path, kind, ...meta, version: hash(body), managed, external });
    }
  }
  return { files, images, articles };
}
export function archive(library: Library) {
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const data = snapshot(library);
        const { files, images, articles } = await entries(data);
        const manifest = {
          created: new Date().toISOString(),
          revision: data.revision,
          articles,
          files: [] as { path: string; size: number; sha256: string }[],
        };
        const zip = new Zip((error, chunk, final) => {
          if (error) throw error;
          controller.enqueue(chunk);
          if (final) controller.close();
        });
        function add(path: string, bytes: Buffer) {
          const entry = new ZipDeflate(path, { level: path.endsWith(".webp") ? 0 : 6 });
          zip.add(entry);
          entry.push(bytes, true);
          manifest.files.push({ path, size: bytes.length, sha256: hash(bytes) });
        }
        for (const [path, bytes] of files) add(path, bytes);
        for (const id of images) add("images/" + id + ".webp", await imageData(id));
        add("manifest.json", Buffer.from(JSON.stringify(manifest, null, 2)));
        zip.end();
      } catch (e) {
        controller.error(e);
      }
    },
  });
}
export function verifyArchive(bytes: Uint8Array, expected?: Library) {
  const files = unzipSync(bytes);
  const json = (path: string) => JSON.parse(Buffer.from(files[path]).toString());
  const manifest = json("manifest.json");
  const paths = new Set<string>();
  for (const { path, size, sha256 } of manifest.files) {
    if (paths.has(path) || files[path]?.length !== size || hash(files[path]) !== sha256)
      throw new StudioError("备份校验失败 " + path);
    paths.add(path);
  }
  const data = snapshot(json("private/library.json"));
  if (
    !paths.has("private/library.json") ||
    data.revision !== manifest.revision ||
    (expected && !isDeepStrictEqual(data, JSON.parse(JSON.stringify(expected)))) ||
    Object.keys(files).length !== paths.size + 1
  )
    throw new StudioError("快照不一致。");
  for (const article of manifest.articles) {
    if (!paths.has(article.path)) throw new StudioError("缺少正文 " + article.path);
    const raw = Buffer.from(files[article.path]).toString();
    const end = raw.indexOf("\n---\n");
    if (end < 0 || hash(raw.slice(end + 5)) !== article.version)
      throw new StudioError("正文版本不一致 " + article.path);
    for (const id of article.managed)
      if (!paths.has("images/" + id + ".webp")) throw new StudioError("缺少图片 " + id);
  }
  return data;
}
