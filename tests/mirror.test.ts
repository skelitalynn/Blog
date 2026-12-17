import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { NextRequest } from "next/server";
import { mirror, renderPosts, MirrorConflict, type Graph } from "../src/studio/mirror";

test("published files only, scoped paths, atomic edits, shared images and manual changes", async () => {
  const id = crypto.randomUUID();
  const article = {
    title: "Sample",
    slug: "sample",
    date: "2026-01-02",
    tags: ["test"],
    excerpt: "",
    content: "![A](/api/studio/images/" + id + ")",
    folder: "private-folder",
    source: "private-source",
    body: "private-edit",
  };
  let posts = [article, { ...article, slug: "other" }];
  let head = "a".repeat(40);
  const files = new Map<string, Buffer>([["blog/personal.md", Buffer.from("manual")]]);
  const entries = (prefix: string) => ({
    __typename: "Tree",
    entries: Array.from(files)
      .filter(([k]) => k.startsWith(prefix) && !k.slice(prefix.length).includes("/"))
      .map(([k, bytes]) => ({
        name: k.slice(prefix.length),
        mode: 33188,
        oid: createHash("sha1")
          .update("blob " + bytes.length + "\0")
          .update(bytes)
          .digest("hex"),
      })),
  });
  let commits = 0;
  const graph: Graph = async (query, vars) => {
    if (query.includes("qualifiedName")) return { repository: { ref: { target: { oid: head } } } };
    if (query.includes("query("))
      return {
        repository: {
          blog: entries("blog/"),
          images: entries("blog/assets/"),
          manifest: files.has("blog/.skelita.json")
            ? { text: files.get("blog/.skelita.json")!.toString() }
            : null,
        },
      };
    const input = vars.input as {
      expectedHeadOid: string;
      fileChanges: { additions: { path: string; contents: string }[]; deletions: { path: string }[] };
    };
    assert.equal(input.expectedHeadOid, head);
    for (const file of input.fileChanges.additions) {
      assert.ok(file.path.startsWith("blog/"));
      files.set(file.path, Buffer.from(file.contents, "base64"));
    }
    for (const file of input.fileChanges.deletions) files.delete(file.path);
    head = String(++commits).repeat(40);
    return { createCommitOnBranch: { commit: { oid: head } } };
  };
  const run = () =>
    mirror(
      graph,
      async () => renderPosts(posts),
      async () => Buffer.from("image"),
    );
  await run();
  await run();
  assert.equal(commits, 1);
  const body = files.get("blog/sample.md")!.toString();
  assert.doesNotMatch(body, /private-/);
  assert.ok(body.includes("./assets/" + id + ".webp"));
  posts = [{ ...article, title: "Updated" }];
  await run();
  assert.ok(!files.has("blog/other.md"));
  assert.match(files.get("blog/sample.md")!.toString(), /Updated/);
  assert.ok(files.has("blog/assets/" + id + ".webp"));
  posts = [];
  await run();
  assert.deepEqual([...files.keys()].sort(), ["blog/.skelita.json", "blog/personal.md"]);
  posts = [article];
  await run();
  files.set("blog/sample.md", Buffer.from("manual change"));
  await assert.rejects(run(), MirrorConflict);
  posts = [];
  await assert.rejects(run(), MirrorConflict);
  assert.equal(files.get("blog/sample.md")!.toString(), "manual change");
});

test("Studio API keeps drafts private and supports independent retry after GitHub failure", async () => {
  const cwd = process.cwd(),
    tmp = await mkdtemp(join(tmpdir(), "note-sync-")),
    original = global.fetch;
  assert.ok(!process.env.BLOB_READ_WRITE_TOKEN && !process.env.VERCEL);
  process.chdir(tmp);
  try {
    const { POST } = await import("../src/app/api/studio/route");
    const { sessionName, provision, setupPassword } = await import("../src/studio/auth");
    const { save } = await import("../src/studio/storage");
    const session = await setupPassword(await provision(), crypto.randomUUID());
    const request = (payload: object, auth = true) =>
      POST(
        new NextRequest("http://localhost/api/studio", {
          method: "POST",
          headers: {
            origin: "http://localhost",
            "x-studio": "1",
            "content-type": "application/json",
            cookie: auth ? sessionName + "=" + session : "",
          },
          body: JSON.stringify(payload),
        }),
      );
    process.env.VERCEL_ENV = "production";
    process.env.NEXT_PUBLIC_SITE_URL = "https://skelita.com";
    delete process.env.STUDIO_NOTE_TOKEN;
    assert.equal((await (await request({ action: "syncNote" })).json()).sync, "disabled");
    process.env.STUDIO_NOTE_TOKEN = "fake";
    assert.equal((await request({ action: "syncNote" }, false)).status, 401);
    const draft = {
      id: crypto.randomUUID(),
      slug: "example",
      title: "Test",
      folder: "Test",
      source: "",
      tags: [],
      body: "published",
    };
    let calls = 0;
    global.fetch = async () => {
      calls++;
      return Response.json({ errors: [{}] });
    };
    await save(0, { action: "folder", folder: "Test" }, []);
    await request({ action: "save", draft, revision: 1 });
    assert.equal(calls, 0);
    await save(2, { action: "publish", id: draft.id, folder: "Test", confirmed: true }, []);
    await request({ action: "save", draft: { ...draft, body: "hidden-revision" }, revision: 3 });
    assert.equal(calls, 0);
    const result = await (
      await request({ action: "withdraw", id: draft.id, revision: 4, confirmed: true })
    ).json();
    assert.equal(result.sync, "failed");
    assert.equal(result.library.published.length, 0);
    assert.equal(result.library.drafts[0].body, "hidden-revision");
    global.fetch = async () => Response.json({ errors: [{ type: "NOT_FOUND" }] });
    assert.equal((await (await request({ action: "syncNote" })).json()).sync, "permission");
    global.fetch = async (_, options) => {
      const { query, variables } = JSON.parse(String(options?.body));
      if (query.includes("qualifiedName"))
        return Response.json({ data: { repository: { ref: { target: { oid: "a".repeat(40) } } } } });
      if (query.includes("query("))
        return Response.json({ data: { repository: { blog: null, images: null, manifest: null } } });
      for (const item of variables.input.fileChanges.additions)
        assert.doesNotMatch(Buffer.from(item.contents, "base64").toString(), /hidden-revision/);
      return Response.json({ data: { createCommitOnBranch: { commit: { oid: "b".repeat(40) } } } });
    };
    assert.equal((await (await request({ action: "syncNote" })).json()).sync, "synced");
  } finally {
    global.fetch = original;
    process.chdir(cwd);
    await rm(tmp, { recursive: true, force: true });
  }
});
