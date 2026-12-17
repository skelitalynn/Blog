import test from "node:test";
import assert from "node:assert/strict";
import { change, emptyLibrary, mutation, type Draft } from "../src/studio/model";
import { extract } from "../src/studio/extract";
import { publicAddress } from "../src/studio/fetch";
import { login, authorized } from "../src/studio/auth";
import { writingInput, parseArticle } from "../src/studio/write";
import { markdownPost } from "../src/content/markdown";
import { fallbackPosts } from "../src/content/fallback";

const sample: Draft = {
  id: crypto.randomUUID(), title: "Test", slug: "test", folder: "",
  body: "Test body", source: "https://example.org/post", tags: [],
};

test("legacy article order, slugs and body format", () => {
  assert.deepEqual(fallbackPosts.map(p => p.slug),
    ["building-a-writing-first-blog", "from-backend-to-frontend", "minimal-ui-notes"]);
  assert.ok(fallbackPosts.every(p => Array.isArray(p.content) && p.content.length === 5));
});

test("Markdown front matter, tags, and invalid file names", () => {
  const text = "---\ntitle: Hello\ndate: 2026-01-01\nexcerpt: Test\ntags: [AI]\n---\n## World";
  assert.equal(markdownPost("notes.md", text).content, "## World");
  assert.throws(() => markdownPost("../notes.md", text));
  assert.throws(() => markdownPost("notes.md", text.replace("2026-01-01", "yesterday")));
});

test("access requires the configured key and an unexpired signature", () => {
  process.env.STUDIO_ACCESS_KEY = crypto.randomUUID();
  assert.equal(login("wrong"), null);
  const session = login(process.env.STUDIO_ACCESS_KEY)!;
  assert.ok(authorized(session));
  assert.ok(!authorized(session + "bad"));
  assert.ok(!authorized("0." + session.split(".").slice(1).join(".")));
  delete process.env.STUDIO_ACCESS_KEY;
  assert.ok(!authorized(session));
});

test("draft is private through save, folder change, stale version and publication retry", () => {
  const saved = change(emptyLibrary(), 0, { action: "save", draft: sample }, []);
  assert.equal(saved.published.length, 0);
  const publish = { action: "publish" as const, folder: "AI", id: sample.id, confirmed: true as const };
  assert.throws(() => mutation.parse({ ...publish, confirmed: false }));
  assert.throws(() => change(saved, 1, publish, []));
  const folder = change(saved, 1, { action: "folder", folder: "AI" }, []);
  const edited = change(folder, 2, { action: "save", draft: { ...sample, folder: "AI", body: "Revised" } }, []);
  assert.throws(() => change(edited, 2, publish, []));
  assert.throws(() => change(edited, 3, { ...publish, folder: "Other" }, []));
  assert.throws(() => change(edited, 3, publish, ["test"]));
  assert.equal(edited.drafts.length, 1);
  const result = change(edited, 3, publish, []);
  assert.equal(result.published[0].content, "Revised");
  assert.equal(result.drafts.length, 0);
  assert.equal(change(result, 3, publish, []).published.length, 1);
});

test("public addresses only", () => {
  for (const ip of ["::1", "::ffff:127.0.0.1", "10.1.1.1", "169.254.169.254", "fc00::1", "127.0.0.1"])
    assert.equal(publicAddress(ip), false);
  assert.ok(publicAddress("8.8.8.8"));
});

const question = "Explain the HTTP cache headers in this code.";
const answer = "Cache-Control tells a browser how to reuse an HTTP response.";
test("ChatGPT application JSON only reads public messages in order", () => {
  const conversation = { messages: [{ role: "user", content: question }, { role: "assistant", content: answer }] };
  const json = JSON.stringify({ conversation, other: "ignored" });
  const result = extract('<script type="application/json">' + json + "</script>", "https://chatgpt.com/share/test");
  assert.equal(result.text, "user: " + question + "\n\nassistant: " + answer);
});

test("Claude markup and empty conversation", () => {
  const url = "https://claude.ai/share/test";
  const html = '<div data-testid="user-message">' + question + '</div><div class="font-claude-response">' + answer + '</div>';
  assert.equal(extract(html, url).text, "user: " + question + "\n\nassistant: " + answer);
  assert.throws(() => extract("<p>Sign in</p>", url));
});

test("web extraction strips navigation and keeps code", () => {
  const html = "<nav>Ignore</nav><article><p>" + answer + "</p><pre>const x = 1;</pre></article><footer>Ignore</footer>";
  const { text } = extract(html, "https://example.org/");
  assert.match(text, /const x = 1;/);
  assert.doesNotMatch(text, /Ignore/);
});

test("writing profile and source are separated, incomplete results rejected", () => {
  const input = writingInput(sample.source, answer, { style: "style-A", skill: "skill-B", examples: "example-C" });
  for (const part of ["style-A", "skill-B", "example-C"]) assert.ok(input[0].content.includes(part));
  assert.deepEqual(JSON.parse(input[1].content), { source: sample.source, text: answer });
  assert.throws(() => parseArticle("# Only title"));
  assert.throws(() => parseArticle("# Outline\n" + "## Section\n".repeat(30)));
  assert.equal(parseArticle("# Test\n" + answer.repeat(4)).title, "Test");
});

test("generation can retry after interruption without touching publication", async () => {
  const { generate } = await import("../src/studio/write");
  const state = emptyLibrary();
  const originalFetch = global.fetch;
  const before = process.env.STUDIO_AI_ENABLED;
  const token = async () => "mock";
  try {
    process.env.STUDIO_AI_ENABLED = "1";
    let finished = false;
    global.fetch = async () => Response.json({ choices: [{
      finish_reason: finished ? "stop" : "length", message: { content: "# Test\n" + answer.repeat(3) },
    }] });
    await assert.rejects(generate(sample.source, answer, state.settings, token), /中断/);
    finished = true;
    const article = await generate(sample.source, answer, state.settings, token);
    assert.equal(article.title, "Test");
    assert.equal(state.published.length, 0);
  } finally {
    global.fetch = originalFetch;
    if (before === undefined) delete process.env.STUDIO_AI_ENABLED;
    else process.env.STUDIO_AI_ENABLED = before;
  }
});

test("local storage reloads saved drafts, rejects competing updates and recovers a failed write", async () => {
  const { mkdtemp, mkdir, rename, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const original = process.cwd();
  const cwd = await mkdtemp(join(tmpdir(), "studio-test-"));
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  const vercel = process.env.VERCEL;
  delete process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.VERCEL;
  try {
    process.chdir(cwd);
    const { readLibrary, save } = await import("../src/studio/storage");
    await save(0, { action: "save", draft: sample }, []);
    const attempts = await Promise.allSettled(["one", "two"].map(folder =>
      save(1, { action: "folder", folder }, [])));
    assert.deepEqual(attempts.map(x => x.status), ["fulfilled", "rejected"]);
    const ready = await save(2, { action: "save", draft: { ...sample, folder: "one" } }, []);
    const publish = { action: "publish" as const, id: sample.id, folder: "one", confirmed: true as const };
    await rename(".studio/library.json", ".studio/saved.json");
    await mkdir(".studio/library.json");
    await assert.rejects(save(3, publish, []));
    await rm(".studio/library.json", { recursive: true });
    await rename(".studio/saved.json", ".studio/library.json");
    assert.deepEqual((await readLibrary()).data, ready);
    const published = await save(3, publish, []);
    assert.equal(published.published.length, 1);
    assert.equal(published.drafts.length, 0);
  } finally {
    process.chdir(original);
    if (token !== undefined) process.env.BLOB_READ_WRITE_TOKEN = token;
    if (vercel !== undefined) process.env.VERCEL = vercel;
    await rm(cwd, { recursive: true, force: true });
  }
});
