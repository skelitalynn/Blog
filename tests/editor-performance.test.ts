import test from "node:test";
import assert from "node:assert/strict";
import { EditorState, Text } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { articleLanguage } from "../src/app/studio/live/code";
import { ensureSyntaxTree } from "@codemirror/language";
import { editorFocus, live } from "../src/app/studio/live/decorations";
import { layoutWindow, plainEdit } from "../src/app/studio/live/window";

test("buffer follows the viewport and stays bounded after a large jump", () => {
  const doc = Text.of(Array(10000).fill("## heading"));
  const start = layoutWindow(doc, 0, doc.line(25).to);
  assert.equal(start.first, 1);
  assert.equal(layoutWindow(doc, doc.line(3).from, doc.line(27).to, start), start);
  const end = layoutWindow(doc, doc.line(9980).from, doc.length, start);
  assert.equal(end.last, doc.lines);
  assert.ok(end.first > 9900);
});

function decorations(state: EditorState) {
  return state.facet(EditorView.decorations).filter((item) => typeof item !== "function");
}

test("moving within prose reuses layout, entering emphasis and selecting text refresh it", () => {
  const doc = "ordinary **bold** text";
  let state = EditorState.create({ doc, extensions: [articleLanguage, live] });
  assert.ok(ensureSyntaxTree(state, doc.length, 1000));
  state = state.update({ effects: editorFocus.of(true), selection: { anchor: 1 } }).state;
  const initial = decorations(state);
  assert.ok(initial.length);
  state = state.update({ selection: { anchor: 3 } }).state;
  assert.equal(decorations(state)[0], initial[0]);
  state = state.update({ selection: { anchor: 12 } }).state;
  const emphasized = decorations(state)[0];
  assert.notEqual(emphasized, initial[0]);
  state = state.update({ selection: { anchor: 1, head: 12 } }).state;
  assert.notEqual(decorations(state)[0], emphasized);
});

test("first layout is bounded and keeps inline and display math distinct", () => {
  const doc = "$z$\n\n$$\nx\n$$\n\n" + "## Title\n\n".repeat(900);
  const state = EditorState.create({ doc, extensions: [articleLanguage, live] });
  assert.ok(ensureSyntaxTree(state, doc.length, 2000));
  const ready = state.update({}).state;
  const items = decorations(ready)[0];
  assert.ok(typeof items !== "function");
  assert.ok(items.size < 100);
  const replacements: number[] = [];
  items.between(0, 12, (from, to) => {
    if (to > from) replacements.push(from);
  });
  assert.deepEqual(replacements, [0, 5]);
});

test("incremental edits stop at Markdown delimiters and line breaks", () => {
  const doc = "## Heading\n\nplain text";
  const state = EditorState.create({
    doc,
    selection: { anchor: doc.length },
    extensions: [articleLanguage, live],
  });
  assert.ok(ensureSyntaxTree(state, doc.length, 1000));
  const ready = state.update({ effects: editorFocus.of(true) }).state;
  const append = (insert: string) =>
    ready.update({
      changes: { from: doc.length, insert },
      selection: { anchor: doc.length + insert.length },
    });
  assert.ok(plainEdit(append("新增内容")));
  assert.ok(!plainEdit(append(" **bold**")));
  assert.ok(!plainEdit(append(" $x$")));
  assert.ok(!plainEdit(append("\n\n## New")));
});
