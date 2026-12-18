import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextRequest } from "next/server";

test("project permissions, revisions, tags, featured order and persisted empty catalog", async () => {
  const cwd = process.cwd();
  const dir = await mkdtemp(join(tmpdir(), "project-test-"));
  const env = { ...process.env };
  delete process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.VERCEL;
  try {
    process.chdir(dir);
    const { POST } = await import("../src/app/api/studio/route");
    const { provision, setupPassword, sessionName } = await import("../src/studio/auth");
    const { readProjects } = await import("../src/studio/projects");
    const session = await setupPassword(await provision(), crypto.randomUUID());
    const send = (body: object, author = true) =>
      POST(
        new NextRequest("http://localhost/api/studio", {
          method: "POST",
          headers: {
            origin: "http://localhost",
            "x-studio": "1",
            "content-type": "application/json",
            cookie: author ? sessionName + "=" + session : "",
          },
          body: JSON.stringify(body),
        }),
      );
    const initial = await readProjects();
    const add = {
      action: "saveProject",
      revision: 0,
      name: "Fourth",
      repository: "https://example.org",
      summary: "Sample",
      tags: ["Tag", "Tag"],
    };
    assert.equal((await send(add, false)).status, 401);
    assert.deepEqual(await (await send({ action: "projectAccess" }, false)).json(), { author: false });
    assert.equal((await send({ ...add, tags: [] })).status, 400);
    assert.equal((await send({ ...add, repository: "invalid" })).status, 400);
    assert.equal((await send(add)).status, 200);
    assert.equal((await send(add)).status, 409);
    assert.equal((await send({ ...add, revision: 1 })).status, 409);
    const saved = await readProjects();
    const id = saved.items[0].id;
    assert.deepEqual(saved.items[0].tags, ["Tag"]);
    assert.deepEqual(saved.featured, initial.featured);
    const feature = { action: "featureProjects", revision: 1 };
    for (const ids of [
      [id],
      [id, id, id],
      [...initial.featured, "missing"],
      [id, "missing", initial.featured[0]],
    ])
      assert.equal((await send({ ...feature, ids })).status, ids.length > 3 ? 400 : 409);
    const ids = [id, initial.featured[2], initial.featured[0]];
    assert.equal((await send({ ...feature, ids })).status, 200);
    assert.equal((await send({ ...add, revision: 2, id, tags: ["Edited"] })).status, 200);
    assert.deepEqual((await readProjects()).featured, ids);
    assert.deepEqual((await readProjects()).items[0].tags, ["Edited"]);
    for (const item of saved.items) {
      const { revision } = await readProjects();
      assert.equal((await send({ action: "deleteProject", revision, id: item.id })).status, 200);
      if (item.id === id)
        assert.deepEqual((await readProjects()).featured, [...ids.slice(1), initial.featured[1]]);
    }
    assert.deepEqual(await readProjects(), { revision: 7, items: [], featured: [] });
  } finally {
    process.chdir(cwd);
    Object.assign(process.env, env);
    await rm(dir, { recursive: true, force: true });
  }
});
