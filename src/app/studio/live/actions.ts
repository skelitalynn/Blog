import {
  autocompletion,
  acceptCompletion,
  completionStatus,
  CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { EditorView, keymap, showTooltip } from "@codemirror/view";
import { Prec, type EditorState } from "@codemirror/state";
import { indentMore, indentLess, insertNewlineAndIndent } from "@codemirror/commands";
import { blocks, blockCursor, literal, insertionPoint } from "./syntax";

function format(view: EditorView, marker: string) {
  const { state } = view;
  const { from, to } = state.selection.main;
  if (state.readOnly) return false;
  if (marker === "##") {
    const line = state.doc.lineAt(from);
    const old = line.text.match(/^#{1,6} /)?.[0] ?? "";
    view.dispatch({
      changes: {
        from: line.from,
        to: line.from + old.length,
        insert: old === "## " ? "" : "## ",
      },
    });
  } else {
    const end = marker === "[" ? "](https://)" : marker;
    const remove =
      from >= marker.length &&
      state.sliceDoc(from - marker.length, from) === marker &&
      state.sliceDoc(to, to + end.length) === end;
    const left = remove ? from - marker.length : from + marker.length;
    const selected = state.sliceDoc(from, to);
    const link = marker === "[" && !remove;
    view.dispatch({
      changes: remove
        ? { from: left, to: to + end.length, insert: selected }
        : { from, to, insert: marker + selected + end },
      selection: link
        ? { anchor: to + 3, head: to + 11 }
        : { anchor: left, head: left + selected.length },
    });
  }
  view.focus();
  return true;
}

function toolbar(state: EditorState) {
  const { from, to, empty } = state.selection.main;
  if (empty || state.readOnly || literal(state, from)) return null;
  return {
    pos: from,
    end: to,
    above: true,
    create(view: EditorView) {
      const dom = document.createElement("div");
      dom.className = "md-format";
      for (const [marker, label, title] of [
        ["**", "B", "加粗"],
        ["*", "𝘐", "斜体"],
        ["~~", "S̶", "删除线"],
        ["`", "<>", "代码"],
        ["[", "↗", "链接"],
        ["##", "H2", "二级标题"],
        ["$", "ƒ", "行内公式"],
      ]) {
        const button = document.createElement("button");
        button.type = "button";
        button.title = title;
        button.setAttribute("aria-label", title);
        button.textContent = label;
        button.onmousedown = (e) => e.preventDefault();
        button.onclick = () => format(view, marker);
        dom.append(button);
      }
      return { dom };
    },
  };
}

export function actions(image: (pos: number) => void) {
  function slash({ state, pos, explicit }: CompletionContext): CompletionResult | null {
    const line = state.doc.lineAt(pos);
    const typed = !explicit && line.text.startsWith("/") && line.to === pos && !literal(state, pos);
    if (state.readOnly || (!explicit && !typed)) return null;
    const query = typed ? line.text.slice(1).toLowerCase() : "";
    return {
      from: typed ? line.from : pos,
      filter: false,
      update: (_result, _from, _to, context) => slash(context),
      options: blocks
        .filter(([name, alias]) => (name + " " + alias).includes(query))
        .map(([label, detail, value]) => ({
          label,
          detail,
          apply(view: EditorView, _: unknown, from: number, to: number) {
            const { at, prefix } = typed ? { at: from, prefix: "" } : insertionPoint(view.state, from, detail);
            view.dispatch({
              changes: { from: at, to: typed ? to : at, insert: prefix + value },
              selection: { anchor: at + prefix.length + blockCursor(value) },
              scrollIntoView: true,
            });
            if (detail === "image") image(at);
          },
        })),
    };
  }
  return [
    autocompletion({
      override: [slash],
      activateOnTypingDelay: 0,
      interactionDelay: 0,
      icons: false,
    }),
    Prec.highest(
      keymap.of([
        {
          key: "Enter",
          run: (view) => {
            if (view.composing) return false;
            if (acceptCompletion(view)) return true;
            // A quick Enter can precede the first asynchronous completion query.
            const { state } = view,
              pos = state.selection.main.head;
            if (completionStatus(state) !== "pending") return false;
            const result = slash(new CompletionContext(state, pos, false));
            if (!result || result.options.length !== 1) return false;
            const option = result.options[0];
            if (typeof option.apply !== "function") return false;
            option.apply(view, option, result.from, pos);
            return true;
          },
        },
        {
          key: "Enter",
          run: (view) =>
            !view.composing &&
            literal(view.state, view.state.selection.main.head) &&
            insertNewlineAndIndent(view),
        },
        {
          key: "Tab",
          run: (view) => {
            const { state } = view,
              { from, empty } = state.selection.main;
            if (!literal(state, from)) return false;
            if (!empty) return indentMore(view);
            view.dispatch(state.replaceSelection("  "));
            return true;
          },
          shift: (view) => literal(view.state, view.state.selection.main.head) && indentLess(view),
        },
      ]),
    ),
    EditorView.inputHandler.of((view, from, to, text) => {
      if (view.composing || from !== to || !["`", "$"].includes(text)) return false;
      const line = view.state.doc.lineAt(from);
      if (
        line.to !== from ||
        line.text !== (text === "`" ? "``" : "$") ||
        literal(view.state, line.from + 1)
      )
        return false;
      const fence = line.text + text;
      view.dispatch({
        changes: { from, to, insert: text + "\n\n" + fence + "\n" },
        selection: { anchor: from + 2 },
        userEvent: "input.type",
      });
      return true;
    }),
  ];
}

export const formatting = [
  showTooltip.compute(["selection", "doc"], toolbar),
  keymap.of(
    [
      ["b", "**"],
      ["i", "*"],
      ["k", "["],
    ].map(([key, m]) => ({
      key: "Mod-" + key,
      run: (view) => format(view, m),
    })),
  ),
];
