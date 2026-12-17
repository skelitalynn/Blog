import { createHash } from "node:crypto";
import { stringify } from "yaml";
import { z } from "zod";
import { markdownPosts } from "@/content/markdown";
import { fallbackPosts } from "@/content/fallback";
import type { Post } from "@/content/types";
import { imageData, pictures } from "./assets";
import { slug } from "./model";
import { readLibrary } from "./storage";

const manifest = ".skelita.json";
const tracked = z.record(
  z.string().regex(/^(?:[a-z0-9]+(?:-[a-z0-9]+)*\.md|assets\/[a-f0-9-]{36}\.webp)$/),
  z.string().regex(/^[a-f0-9]{40}$/),
);
export type Graph = (query: string, variables: Record<string, unknown>) => Promise<unknown>;
const headQuery =
  'query { repository(owner:"skelitalynn",name:"note"){ref(qualifiedName:"refs/heads/master"){target{oid}}}}';
const readQuery = `query($blog:String!,$images:String!,$manifest:String!){
 repository(owner:"skelitalynn",name:"note"){
 blog:object(expression:$blog){__typename ...on Tree{entries{name oid mode}}}
 images:object(expression:$images){__typename ...on Tree{entries{name oid mode}}}
 manifest:object(expression:$manifest){__typename ...on Blob{text}}
 }}`;
const commitQuery = `mutation($input:CreateCommitOnBranchInput!){
createCommitOnBranch(input:$input){commit{oid}}}`;
const tree = z
  .object({
    __typename: z.literal("Tree"),
    entries: z.array(z.object({ name: z.string(), oid: z.string(), mode: z.number() })),
  })
  .nullable();
const snapshot = z.object({
  repository: z.object({ blog: tree, images: tree, manifest: z.object({ text: z.string() }).nullable() }),
});
const oid = z.string().regex(/^[0-9a-f]{40}$/);
export class MirrorConflict extends Error {}

export function renderPosts(posts: Post[]) {
  const files = new Map<string, Buffer>(),
    images = new Set<string>();
  for (const { slug: path, title, date, tags, content } of posts) {
    const name = slug.parse(path) + ".md";
    if (files.has(name)) throw new MirrorConflict();
    let body = [content].flat().join("\n\n");
    for (const id of pictures(body).managed) {
      images.add(id);
      body = body.replaceAll("/api/studio/images/" + id, "./assets/" + id + ".webp");
    }
    const header = stringify({ title, date, tags, url: "https://skelita.com/blog/" + path });
    files.set(
      name,
      Buffer.from("---\n" + header + "---\n\n# " + title.replace(/[\r\n]+/g, " ") + "\n\n" + body + "\n"),
    );
  }
  return { files, images };
}

export async function publicSnapshot() {
  const { data, exists } = await readLibrary(true);
  if (!exists) throw new Error("Studio snapshot unavailable");
  return renderPosts([...fallbackPosts, ...(await markdownPosts()), ...data.published]);
}

export async function mirror(graph: Graph, load = publicSnapshot, asset = imageData) {
  const result = await graph(headQuery, {});
  const head = z
    .object({ repository: z.object({ ref: z.object({ target: z.object({ oid }) }) }) })
    .parse(result).repository.ref.target.oid;
  const prefix = head + ":blog";
  const { repository: remote } = snapshot.parse(
    await graph(readQuery, { blog: prefix, images: prefix + "/assets", manifest: prefix + "/" + manifest }),
  );
  const known = tracked.parse(JSON.parse(remote.manifest?.text ?? "{}"));
  const actual = new Map<string, string>();
  for (const [tree, path] of [
    [remote.blog, ""],
    [remote.images, "assets/"],
  ] as const) {
    for (const entry of tree?.entries ?? [])
      actual.set(path + entry.name, entry.mode === 33188 ? entry.oid : "nonregular");
  }
  if (actual.has(manifest) && !remote.manifest) throw new MirrorConflict();
  const { files, images } = await load();
  const next: Record<string, string> = {};
  const additions: { path: string; contents: string }[] = [],
    deletions: { path: string }[] = [];
  function add(path: string, bytes: Buffer) {
    const sha = createHash("sha1")
      .update("blob " + bytes.length + "\0")
      .update(bytes)
      .digest("hex");
    next[path] = sha;
    if (actual.get(path) === sha) return;
    if (actual.has(path) && actual.get(path) !== known[path]) throw new MirrorConflict();
    additions.push({ path: "blog/" + path, contents: bytes.toString("base64") });
  }
  for (const [path, bytes] of files) add(path, bytes);
  for (const id of images) {
    const path = "assets/" + id + ".webp";
    if (known[path] && actual.get(path) === known[path]) next[path] = known[path];
    else add(path, await asset(id));
  }
  for (const [path, sha] of Object.entries(known)) {
    if (next[path] || !actual.has(path)) continue;
    if (actual.get(path) !== sha) throw new MirrorConflict();
    deletions.push({ path: "blog/" + path });
  }
  const contents = JSON.stringify(next, Object.keys(next).sort(), 2) + "\n";
  if (contents !== remote.manifest?.text)
    additions.push({ path: "blog/" + manifest, contents: Buffer.from(contents).toString("base64") });
  if (!additions.length && !deletions.length) return head;
  const response = await graph(commitQuery, {
    input: {
      branch: { repositoryNameWithOwner: "skelitalynn/note", branchName: "master" },
      expectedHeadOid: head,
      message: { headline: "blog: 同步 skelita.com 公开文章" },
      fileChanges: { additions, deletions },
    },
  });
  return z.object({ createCommitOnBranch: z.object({ commit: z.object({ oid }) }) }).parse(response)
    .createCommitOnBranch.commit.oid;
}
