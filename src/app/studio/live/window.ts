import { syntaxTree } from "@codemirror/language";
import type { Text, Transaction } from "@codemirror/state";

export type LineWindow = { first: number; last: number };

// CodeMirror's viewport already extends beyond the screen. Keep a small margin
// so short scrolls don't repeatedly rebuild decorations at the same boundary.
const margin = 32;
export function layoutWindow(doc: Text, from: number, to: number, current?: LineWindow) {
  const start = doc.lineAt(from).number;
  const end = doc.lineAt(to).number;
  if (
    current &&
    current.first <= start &&
    current.last >= end &&
    start - current.first <= 2 * margin &&
    current.last - end <= 2 * margin
  )
    return current;
  return { first: Math.max(1, start - margin), last: Math.min(doc.lines, end + margin) };
}

// A single edit within an unformatted paragraph cannot move a block boundary
// when both complete trees still contain exactly that same plain paragraph.
export function plainEdit(tr: Transaction) {
  const before = tr.startState.selection.main,
    after = tr.newSelection.main;
  if (!tr.docChanged || !before.empty || !after.empty || tr.startState.doc.lines !== tr.newDoc.lines)
    return false;
  const oldTree = syntaxTree(tr.startState),
    newTree = syntaxTree(tr.state);
  if (oldTree.length !== tr.startState.doc.length || newTree.length !== tr.newDoc.length) return false;
  const prev = oldTree.resolve(before.head, -1),
    next = newTree.resolve(after.head, -1);
  if (
    prev.name !== "Paragraph" ||
    next.name !== "Paragraph" ||
    prev.firstChild ||
    next.firstChild ||
    prev.parent?.name !== "Document" ||
    next.parent?.name !== "Document" ||
    prev.from !== next.from ||
    prev.to + tr.newDoc.length - tr.startState.doc.length !== next.to
  )
    return false;
  let count = 0,
    inside = false;
  tr.changes.iterChangedRanges((a, b, c, d) => {
    count++;
    inside = a >= prev.from && b <= prev.to && c >= next.from && d <= next.to;
  });
  return count === 1 && inside;
}
