import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextRequest } from "next/server";

test("guestbook keeps pending entries and replies private, enforces limits and verifies moderation", async (t) => {
  const cwd = process.cwd(),
    dir = await mkdtemp(join(tmpdir(), "book-"));
  const env = { ...process.env };
  delete process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.VERCEL;
  try {
    process.chdir(dir);
    const { POST, GET } = await import("../src/app/api/guestbook/route");
    const { POST: studio } = await import("../src/app/api/studio/route");
    const { provision, setupPassword, sessionName } = await import("../src/studio/auth");
    const { submitEntry, RateLimit } = await import("../src/studio/guestbook");
    const session = await setupPassword(await provision(), crypto.randomUUID());
    const origin = "http://localhost";
    function post(body: object, source = origin) {
      return POST(
        new NextRequest(origin + "/api/guestbook", {
          method: "POST",
          headers: { origin: source, "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
      );
    }
    function manage(op: string, id?: string, reply?: string, auth = true) {
      return studio(
        new NextRequest(origin + "/api/studio", {
          method: "POST",
          headers: {
            origin,
            "content-type": "application/json",
            "x-studio": "1",
            cookie: auth ? sessionName + "=" + session : "",
          },
          body: JSON.stringify({ action: "guestbook", op, id, reply }),
        }),
      );
    }
    const read = async () => (await (await GET()).json()).entries;
    assert.equal((await post({ message: "test" }, "https://example.org")).status, 403);
    for (const data of [
      { message: " " },
      { message: "<b>hello</b>" },
      { name: "a".repeat(25), message: "test" },
      { message: "a".repeat(501) },
      { message: "test", approved: true },
      { message: "test\u0000" },
    ])
      assert.equal((await post(data)).status, 400);
    assert.equal((await post({ message: "a".repeat(5000) })).status, 413);
    assert.equal((await post({ message: " Hello 🌸\nworld " })).status, 202);
    assert.equal((await post({ message: "another" })).status, 429);
    await assert.rejects(submitEntry({ message: "Hello 🌸\nworld" }, "another"), RateLimit);
    assert.deepEqual(await read(), []);
    const { entries } = await (await manage("list")).json();
    assert.equal(entries.length, 1);
    const { id } = entries[0];
    for (const op of ["list", "approve", "reply", "delete"])
      assert.equal((await manage(op, id, "ok", false)).status, 401);
    assert.equal((await manage("reply", id, "<p>bad</p>")).status, 400);
    assert.equal((await manage("reply", id, "Thank you")).status, 200);
    assert.deepEqual(await read(), []);
    assert.equal((await manage("approve", id)).status, 200);
    assert.deepEqual(await read(), [
      { id, name: "", created: entries[0].created, message: "Hello 🌸\nworld", reply: "Thank you" },
    ]);
    assert.equal((await manage("delete", id)).status, 200);
    assert.deepEqual(await read(), []);
    assert.equal((await post({ message: "again" })).status, 429);
    let now = Date.now();
    t.mock.method(Date, "now", () => now);
    await submitEntry({ name: " Lilly ", message: "Great!" }, "192.0.2.111");
    assert.equal((await (await manage("list")).json()).entries[0].name, "Lilly");
    assert.ok(!(await readFile(".studio/guestbook.json", "utf8")).includes("192.0.2.111"));
    for (let i = 1; i < 5; i++) {
      now += 61000;
      await submitEntry({ message: "Note " + i }, "192.0.2.111");
    }
    now += 61000;
    await assert.rejects(submitEntry({ message: "Sixth" }, "192.0.2.111"), RateLimit);
    now += 3600000;
    await submitEntry({ message: "Sixth" }, "192.0.2.111");
  } finally {
    process.chdir(cwd);
    Object.assign(process.env, env);
    await rm(dir, { recursive: true, force: true });
  }
});
