import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("single-use setup, password rotation, old session revocation and login throttling", async () => {
  const cwd = process.cwd();
  const dir = await mkdtemp(join(tmpdir(), "password-test-"));
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  const vercel = process.env.VERCEL;
  delete process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.VERCEL;
  try {
    process.chdir(dir);
    const { provision, setupPassword, authorized, login, issueControls, showControls } = await import("../src/studio/auth");
    const first = crypto.randomUUID(), next = crypto.randomUUID();
    assert.equal(await login(first), null);
    const old = await provision();
    const link = await provision();
    await assert.rejects(setupPassword(old, first));
    const initialSession = await setupPassword(link, first);
    await assert.rejects(setupPassword(link, next));
    await assert.rejects(provision());
    assert.ok(await authorized(initialSession));
    const controls = await issueControls(initialSession);
    assert.ok(controls);
    assert.equal(controls.expires.getTime(), Number(initialSession.split(".")[0]));
    assert.ok(await showControls(controls.value));
    assert.equal(await authorized(controls.value), false);
    assert.equal(await showControls(initialSession), false);
    assert.equal(await showControls(undefined), false);
    assert.equal(await issueControls(undefined), undefined);
    assert.equal(await showControls(controls.value + "x"), false);
    assert.ok(!(await authorized(initialSession + "bad")));
    const other = await login(first);
    assert.ok(other);
    assert.equal(await login("wrong", { session: other, password: next }), null);
    assert.ok(await authorized(other));
    const updated = await login(first, { session: initialSession, password: next });
    assert.ok(updated && await authorized(updated));
    assert.ok(!(await authorized(initialSession)));
    assert.equal(await showControls(controls.value), false);
    assert.equal(await issueControls(initialSession), undefined);
    assert.ok(await showControls((await issueControls(updated))?.value));
    assert.ok(!(await authorized(other)));
    assert.equal(await login(first), null);
    assert.ok(await login(next));
    const stored = await readFile(".studio/password.json", "utf8");
    assert.ok(!stored.includes(first) && !stored.includes(next) && !stored.includes(link));
    for (let i = 0; i < 5; i++) assert.equal(await login("wrong"), null);
    await assert.rejects(login("wrong"), /稍后/);
  } finally {
    process.chdir(cwd);
    if (token !== undefined) process.env.BLOB_READ_WRITE_TOKEN = token;
    if (vercel !== undefined) process.env.VERCEL = vercel;
    await rm(dir, { recursive: true, force: true });
  }
});
