import { EditorState, StateEffect, type Range } from "@codemirror/state";
import { Decoration, EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";
import {
  getIndentation,
  HighlightStyle,
  IndentContext,
  indentService,
  Language,
  LanguageDescription,
  syntaxTree,
} from "@codemirror/language";
import { highlightTree, tags } from "@lezer/highlight";
import type { MarkdownParser } from "@lezer/markdown";
import type { SyntaxNode } from "@lezer/common";
import { plainEdit } from "./window";
import { formulas } from "./syntax";

const colors = HighlightStyle.define([
  {
    tag: [tags.keyword, tags.modifier, tags.operatorKeyword],
    class: "md-keyword",
  },
  { tag: [tags.string, tags.regexp, tags.attributeValue], class: "md-string" },
  {
    tag: [tags.number, tags.bool, tags.typeName, tags.function(tags.variableName)],
    class: "md-value",
  },
  { tag: tags.comment, class: "md-comment" },
]);

// Keep Markdown structure incremental without mounting a language parser for
// every fenced example in the article. Retain Markdown key bindings and paste.
const language = new Language(
  markdownLanguage.data,
  (markdownLanguage.parser as MarkdownParser).configure(formulas),
  [],
  "markdown",
);

function fence(state: EditorState, node: SyntaxNode) {
  const info = node.getChild("CodeInfo");
  if (!info) return;
  const name = state.sliceDoc(info.from, info.to).split(/\s/)[0];
  if (name === "mermaid") return;
  const description = LanguageDescription.matchLanguageName(languages, name, true);
  if (!description) return;
  const from = state.doc.lineAt(node.from).to + 1;
  const to = node.lastChild?.name === "CodeMark" ? state.doc.lineAt(node.to).from - 1 : node.to;
  if (to >= from) return { from, to, description };
}

// Delegate Enter and tab indentation to the selected language only when requested.
const codeIndent = indentService.of((context, pos) => {
  const state = context.state;
  let node = syntaxTree(state).resolve(pos, -1);
  while (node.parent && node.name !== "FencedCode") node = node.parent;
  if (node.name !== "FencedCode") return;
  const block = fence(state, node);
  if (!block?.description.support || pos < block.from || pos > block.to) return;
  const local = EditorState.create({
    doc: state.doc.slice(block.from, block.to),
    extensions: block.description.support.language,
  });
  const at = pos - block.from;
  return getIndentation(
    new IndentContext(local, { simulateBreak: context.simulatedBreak === pos ? at : undefined }),
    at,
  );
});

type Tokens = Range<Decoration>[];
const loaded = StateEffect.define<LanguageDescription>();
const highlights = ViewPlugin.fromClass(
  class {
    decorations = Decoration.none;
    private cache = new Map<string, Tokens>();
    private loading = new Set<LanguageDescription>();
    private destroyed = false;
    constructor(view: EditorView) {
      this.draw(view);
    }
    update(update: ViewUpdate) {
      if (
        !update.viewportMoved &&
        update.transactions.length === 1 &&
        plainEdit(update.transactions[0])
      ) {
        this.decorations = this.decorations.map(update.changes);
        return;
      }
      if (
        update.transactions.some((tr) => tr.effects.some((e) => e.is(loaded))) ||
        update.viewportChanged ||
        update.docChanged ||
        syntaxTree(update.startState) !== syntaxTree(update.state)
      )
        this.draw(update.view);
    }
    destroy() {
      this.destroyed = true;
    }
    private draw(view: EditorView) {
      const { state, viewport } = view;
      const marks: Tokens = [];
      // Only retain the current viewport, never store private code globally.
      const next = new Map<string, Tokens>();
      syntaxTree(state).iterate({
        ...viewport,
        enter: (ref) => {
          if (ref.name !== "FencedCode") return;
          const block = fence(state, ref.node);
          if (!block) return false;
          const { description, from, to } = block;
          if (!description.support) {
            if (!this.loading.has(description)) {
              this.loading.add(description);
              description
                .load()
                .then(() => {
                  if (!this.destroyed) view.dispatch({ effects: loaded.of(description) });
                })
                .catch(() => {
                  /* Plain text remains editable when a language chunk fails. */
                });
            }
            return false;
          }
          const text = state.sliceDoc(from, to);
          const key = description.name + "\n" + text;
          let tokens = next.get(key) ?? this.cache.get(key);
          if (!tokens) {
            const parsed: Tokens = [];
            highlightTree(description.support.language.parser.parse(text), colors, (a, b, cls) => {
              parsed.push(Decoration.mark({ class: cls }).range(a, b));
            });
            tokens = parsed;
          }
          next.set(key, tokens);
          for (const token of tokens) marks.push(token.value.range(from + token.from, from + token.to));
          return false;
        },
      });
      this.cache = next;
      this.decorations = Decoration.set(marks, true);
    }
  },
  { decorations: (plugin) => plugin.decorations },
);
export const articleLanguage = [
  language,
  markdown({ completeHTMLTags: false }).support,
  codeIndent,
  highlights,
];
