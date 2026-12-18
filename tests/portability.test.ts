import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, mkdir, utimes } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unzipSync, zipSync } from "fflate";
import { emptyLibrary, type Draft } from "../src/studio/model";

test("private archive, checked migration, independent revisions, images and rollback", async () => {
  const dir = await mkdtemp(join(tmpdir(), "blog-storage-")),
    cwd = process.cwd();
  delete process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.VERCEL;
  process.chdir(dir);
  try {
    const { archive, verifyArchive } = await import("../src/studio/backup");
    const { save, readLibrary, root, freeze, switchFormat, publicImage, collectUnused } =
      await import("../src/studio/storage");
    const { imagePath } = await import("../src/studio/assets");
    const { writeBytes, readBytes } = await import("../src/studio/files");
    const a: Draft = {
      id: crypto.randomUUID(),
      title: "A",
      body: "draft",
      tags: [],
      folder: "AI",
      source: "",
      slug: "a",
    };
    const b = { ...a, id: crypto.randomUUID(), slug: "b" };
    const data = { ...emptyLibrary(), revision: 8, folders: ["AI"], drafts: [a, b] };
    await mkdir(".studio");
    await writeFile(".studio/library.json", JSON.stringify(data));
    const zip = async () =>
      Buffer.from(await new Response(archive((await readLibrary()).data)).arrayBuffer());
    await writeFile(".studio/password.json", '{"digest":"never-export-this"}');
    assert.ok(
      !Object.values(unzipSync(await zip())).some((bytes) =>
        Buffer.from(bytes).includes("never-export-this"),
      ),
    );
    const snapshot = verifyArchive(await zip(), data);
    const recovery = await mkdtemp(join(tmpdir(), "restore-"));
    process.chdir(recovery);
    await root.write(snapshot);
    assert.deepEqual((await readLibrary()).data, data);
    process.chdir(dir);
    await rm(recovery, { recursive: true, force: true });
    assert.deepEqual(snapshot, data);
    const { publicSnapshot } = await import("../src/studio/mirror");
    assert.equal((await publicSnapshot()).files.size, 0, "draft-only site has no sample posts");
    const files = unzipSync(await zip());
    assert.equal(Object.keys(files).filter((k) => k.startsWith("legacy/")).length, 0);
    files["private/library.json"][1] ^= 1;
    assert.throws(() => verifyArchive(zipSync(files)));
    await assert.rejects(switchFormat(2));
    await freeze(true);
    await assert.rejects(save(8, { action: "save", draft: a }, []));
    await writeFile(".studio/articles", "interrupt");
    await assert.rejects(switchFormat(2));
    assert.deepEqual((await readLibrary()).data, data);
    await rm(".studio/articles");
    await switchFormat(2);
    await switchFormat(2);
    assert.deepEqual(JSON.parse(JSON.stringify((await readLibrary()).data)), data);
    await switchFormat(1);
    assert.deepEqual((await readLibrary()).data, data);
    await switchFormat(2);
    await freeze(false);
    const changed = await Promise.all(
      [a, b].map((draft) => save(8, { action: "save", draft: { ...draft, title: "new" } }, [])),
    );
    assert.equal(changed[1].revision, 10);
    await assert.rejects(save(8, { action: "save", draft: a }, []));
    const id = crypto.randomUUID(),
      md = "![x](/api/studio/images/" + id + ")";
    const edit = { ...a, body: md };
    await assert.rejects(save(10, { action: "save", draft: edit }, []));
    assert.equal((await readLibrary()).data.revision, 10);
    await writeBytes(imagePath(id), Buffer.from("test"));
    await save(10, { action: "save", draft: edit }, []);
    assert.equal(await publicImage(id), false);
    const publish = { action: "publish" as const, id: a.id, confirmed: true as const, folder: "AI" };
    await save(11, publish, []);
    assert.equal(await publicImage(id), true);
    const revised = await save(12, { action: "save", draft: { ...a, body: "private" } }, []);
    assert.equal(revised.published[0].content, md);
    const exported = unzipSync(await zip());
    assert.ok(exported["published/" + a.id + ".md"] && exported["private/drafts/" + a.id + ".md"]);
    delete exported[imagePath(id)];
    assert.throws(() => verifyArchive(zipSync(exported)));
    await save(13, { action: "save", draft: { ...b, body: md } }, []);
    await save(14, { ...publish, id: b.id }, []);
    await save(15, publish, []);
    await save(15, publish, []);
    assert.equal(await publicImage(id), true);
    await save(16, { action: "withdraw", id: b.id, confirmed: true }, []);
    assert.equal(await publicImage(id), false);
    await assert.rejects(save(17, { action: "save", draft: { ...b, slug: "new" } }, []));
    await save(17, { action: "delete", id: b.id, confirmed: true }, []);
    await utimes(".studio/" + imagePath(id) + ".json", new Date(0), new Date(0));
    await freeze(true);
    await collectUnused();
    assert.equal(await readBytes(imagePath(id)), undefined);
    await assert.rejects(switchFormat(1));
    assert.ok("schema" in (await root.read()).data);
  } finally {
    process.chdir(cwd);
    await rm(dir, { recursive: true, force: true });
  }
});

test("rename, move, stale directory operations, latest private revision on withdrawal", async () => {
  const { change, mutation } = await import("../src/studio/model");
  const a: Draft = {
    id: crypto.randomUUID(),
    title: "A",
    body: "original",
    tags: [],
    folder: "AI",
    source: "",
    slug: "a",
  };
  const data = { ...emptyLibrary(), folders: ["AI", "Notes"], drafts: [a] };
  const publish = { action: "publish" as const, id: a.id, folder: "AI", confirmed: true as const };
  const live = change(data, 0, publish, []);
  assert.throws(() => mutation.parse({ action: "delete", id: a.id }));
  assert.throws(() => change(live, 1, { action: "removeFolder", folder: "AI" }, []));
  assert.throws(() => change(live, 1, { action: "rename", folder: "AI", name: "Notes" }, []));
  assert.throws(() => change(live, 1, { action: "move", id: a.id, folder: "none" }, []));
  const edited = change(live, 1, { action: "save", draft: { ...a, body: "private" } }, []);
  const renamed = change(edited, 2, { action: "rename", folder: "AI", name: "Tech" }, []);
  assert.equal(renamed.drafts[0].folder, "Tech");
  assert.equal(renamed.published[0].folder, "Tech");
  const moved = change(renamed, 3, { action: "move", id: a.id, folder: "Notes" }, []);
  assert.throws(() => change(moved, 3, { action: "removeFolder", folder: "Tech" }, []));
  const removed = change(moved, 4, { action: "removeFolder", folder: "Tech" }, []);
  assert.equal(removed.published[0].slug, "a");
  assert.equal(removed.published[0].content, "original");
  const result = change(removed, 5, { action: "withdraw", id: a.id, confirmed: true }, []);
  assert.equal(result.drafts[0].body, "private");
  assert.equal(result.published.length, 0);
});
