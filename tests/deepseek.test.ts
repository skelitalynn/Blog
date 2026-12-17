import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextRequest } from "next/server";

test("DeepSeek consent, sensitive data isolation, errors, rate limit and explicit retry", async () => {
  const cwd = process.cwd(),
    dir = await mkdtemp(join(tmpdir(), "blog-ai-"));
  const originalFetch = global.fetch;
  delete process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.VERCEL;
  process.chdir(dir);
  try {
    const { generate, review, enabled } = await import("../src/studio/write");
    const { POST } = await import("../src/app/api/studio/route");
    const { save, readLibrary } = await import("../src/studio/storage");
    const { provision, setupPassword, sessionName } = await import("../src/studio/auth");
    const session = await setupPassword(await provision(), crypto.randomUUID());
    await save(
      0,
      { action: "settings", settings: { style: "private", skill: "secret", examples: "examples" } },
      [],
    );
    const source = "https://example.org/",
      text = "HTTP caching and conditional requests for public articles.".repeat(3);
    const request = (payload: object, authenticated = true) =>
      POST(
        new NextRequest("http://localhost/api/studio", {
          method: "POST",
          headers: {
            origin: "http://localhost",
            "x-studio": "1",
            "content-type": "application/json",
            cookie: authenticated ? sessionName + "=" + session : "",
          },
          body: JSON.stringify({ source, text, ...payload }),
        }),
      );
    let calls = 0,
      status = 200;
    let output = "# Hello\n" + text;
    let finish = "stop";
    global.fetch = async (url, options) => {
      calls++;
      assert.equal(url, "https://api.deepseek.com/chat/completions");
      const payload = JSON.parse(String(options?.body));
      assert.deepEqual(JSON.parse(payload.messages[1].content), { source, text });
      assert.doesNotMatch(JSON.stringify(payload), /private|secret|examples|写作样文/);
      assert.ok(!JSON.stringify(payload).includes(session));
      if (status === 0) throw new Error("timeout");
      return Response.json(
        { choices: [{ finish_reason: finish, message: { content: output } }] },
        { status },
      );
    };
    process.env.STUDIO_AI_ENABLED = "1";
    delete process.env.DEEPSEEK_API_KEY;
    assert.equal(enabled(), false);
    assert.equal((await request({ action: "review" })).status, 409);
    process.env.DEEPSEEK_API_KEY = "test-only";
    process.env.STUDIO_AI_ENABLED = "0";
    await assert.rejects(review(session, source, text));
    process.env.STUDIO_AI_ENABLED = "1";
    assert.equal((await request({ action: "generate" }, false)).status, 401);
    const { nonce } = await review(session, source, text);
    assert.equal((await request({ action: "generate", nonce })).status, 409);
    await assert.rejects(generate(session, source, text + "altered", nonce));
    await assert.rejects(generate("other", source, text, nonce));
    assert.equal(calls, 0);
    const result = await request({ action: "generate", nonce, consent: "public-source-only" });
    assert.equal((await result.json()).title, "Hello");
    await assert.rejects(generate(session, source, text, nonce));
    assert.equal(calls, 1);
    const submit = async () => {
      await rm(".studio/generation.json");
      return generate(session, source, text, (await review(session, source, text)).nonce);
    };
    for (const [code, message] of [
      [401, /密钥/],
      [402, /余额/],
      [429, /过多/],
      [503, /不可用/],
      [0, /超时/],
    ] as const) {
      status = code;
      await assert.rejects(submit(), message);
    }
    status = 200;
    finish = "length";
    await assert.rejects(submit(), /中断/);
    finish = "stop";
    output = "";
    await assert.rejects(submit());
    output = text;
    await assert.rejects(submit(), /标题/);
    assert.equal(calls, 9);
    assert.equal((await readLibrary()).data.revision, 1);
  } finally {
    global.fetch = originalFetch;
    process.chdir(cwd);
    await rm(dir, { recursive: true, force: true });
  }
});
