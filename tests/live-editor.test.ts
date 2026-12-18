import test from "node:test";
import assert from "node:assert/strict";
import { EditorState } from "@codemirror/state";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import {
  formulas,
  blocks,
  blockCursor,
  literal,
  insertionPoint,
} from "../src/app/studio/live/syntax";
import { pictures } from "../src/studio/assets";

function parse(doc: string) {
  const state = EditorState.create({
    doc,
    extensions: markdown({ base: markdownLanguage, extensions: [formulas] }),
  });
  assert.ok(ensureSyntaxTree(state, doc.length, 1000));
  return state.update({}).state;
}

test("editor keeps math separate from Markdown and fenced code", () => {
  const state = parse(
    "中文 $a_b$\n\n$$\nx^2\n$$\n\n```ts\n/foo $raw$\n```\n\n/end",
  );
  const tree = syntaxTree(state).toString();
  assert.match(tree, /DisplayMath/);
  assert.equal(tree.match(/InlineMath/g)?.length, 1);
  assert.ok(literal(state, state.doc.line(8).to));
  assert.ok(!literal(state, state.doc.length));
  assert.equal(state.doc.sliceString(0, 2), "中文");
});

test("block presets position the caret inside the editable content", () => {
  for (const [, kind, body] of blocks) {
    const cursor = blockCursor(body);
    assert.ok(cursor >= 0 && cursor <= body.length);
    if (["code", "math latex", "mermaid"].includes(kind))
      assert.equal(parse(body).doc.lineAt(cursor).number, 2);
  }
});

test("image-looking text inside math and diagrams stays private", () => {
  const ref = "![alt](/api/studio/images/12345678-1234-1234-1234-123456789abc)";
  assert.deepEqual(
    pictures(["$$", ref, "$$", "", "```mermaid", ref, "```"].join("\n")),
    { managed: [], external: [] },
  );
  assert.equal(pictures(ref).managed.length, 1);
});

test("click insertion preserves text and moves new blocks past a code fence", () => {
  const state = parse("文字段落\n\n```js\nx()\n```\n");
  assert.deepEqual(insertionPoint(state, 2, "code"), { at: 4, prefix: "\n\n" });
  assert.deepEqual(insertionPoint(state, 2, "inline math"), { at: 2, prefix: "" });
  assert.deepEqual(insertionPoint(state, state.doc.line(4).from + 1, "table"), {
    at: state.doc.line(5).to, prefix: "\n\n",
  });
});
