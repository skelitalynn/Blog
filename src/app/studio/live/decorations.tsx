import { StateEffect, StateField, type EditorState, type Range } from "@codemirror/state";
import { Decoration, EditorView, WidgetType } from "@codemirror/view";
import { syntaxTree } from "@codemirror/language";
import { createRoot, type Root } from "react-dom/client";
import { Markdown } from "@/components/markdown";

export const editorFocus = StateEffect.define<boolean>();
const numbers = StateEffect.define<null>();

class Preview extends WidgetType {
  constructor(
    readonly raw: string,
    readonly offset: number,
    readonly block: boolean,
  ) {
    super();
  }
  eq(other: Preview) {
    return this.raw === other.raw && this.offset === other.offset && this.block === other.block;
  }
  toDOM(view: EditorView) {
    const el = document.createElement(this.block ? "div" : "span");
    el.className = "md-render";
    const root = createRoot(el);
    roots.set(el, root);
    root.render(<Markdown body={this.raw} />);
    el.onmousedown = (e) => {
      e.preventDefault();
      const anchor = view.posAtDOM(el) + this.offset;
      view.dispatch({ selection: { anchor }, effects: editorFocus.of(true) });
      view.focus();
    };
    return el;
  }
  destroy(el: HTMLElement) {
    const root = roots.get(el);
    queueMicrotask(() => root?.unmount());
  }
}
const roots = new WeakMap<HTMLElement, Root>();

class Label extends WidgetType {
  constructor(readonly label: string) {
    super();
  }
  eq(other: Label) {
    return this.label === other.label;
  }
  toDOM(view: EditorView) {
    const el = document.createElement("span");
    el.textContent = this.label;
    if (this.label === "☐" || this.label === "☑") {
      el.style.cursor = "pointer";
      el.onmousedown = (e) => {
        e.preventDefault();
        const from = view.posAtDOM(el) + 1;
        view.dispatch({
          changes: {
            from,
            to: from + 1,
            insert: this.label === "☐" ? "x" : " ",
          },
        });
      };
    }
    return el;
  }
}

const languages = [
  "",
  "js",
  "ts",
  "jsx",
  "tsx",
  "python",
  "json",
  "html",
  "css",
  "sql",
  "java",
  "go",
  "rust",
  "cpp",
  "c",
  "bash",
  "yaml",
  "markdown",
  "mermaid",
];
class CodeTools extends WidgetType {
  constructor(
    readonly lang: string,
    readonly numbered: boolean,
    readonly code: string,
  ) {
    super();
  }
  eq(other: CodeTools) {
    return this.lang === other.lang && this.numbered === other.numbered && this.code === other.code;
  }
  toDOM(view: EditorView) {
    const el = document.createElement("span");
    el.className = "md-tools";
    const select = document.createElement("select");
    select.setAttribute("aria-label", "代码语言");
    for (const lang of new Set([...languages, this.lang]))
      select.add(new Option(lang || "纯文本", lang, false, lang === this.lang));
    select.onchange = () => {
      const line = view.state.doc.lineAt(view.posAtDOM(el));
      const from = line.from + line.text.match(/^\s*(?:`{3,}|~{3,})\s*/)![0].length;
      view.dispatch({
        changes: { from, to: from + this.lang.length, insert: select.value },
      });
      view.focus();
    };
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.textContent = "行号";
    toggle.setAttribute("aria-pressed", String(this.numbered));
    toggle.onclick = () => view.dispatch({ effects: numbers.of(null) });
    const copy = document.createElement("button");
    copy.type = "button";
    copy.textContent = "复制";
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(this.code);
        copy.textContent = "已复制";
      } catch {
        copy.textContent = "请手动复制";
      }
      setTimeout(() => (copy.textContent = "复制"), 1600);
    };
    el.append(select, toggle, copy);
    return el;
  }
}

const marks: Record<string, string> = {
  StrongEmphasis: "bold",
  Emphasis: "italic",
  Strikethrough: "strike",
  InlineCode: "inline",
  Link: "link",
};

function decorate(state: EditorState, focused: boolean, numbered: boolean) {
  const {
    doc,
    selection: { main },
  } = state;
  const result: Range<Decoration>[] = [];
  const replace = (from: number, to: number, widget?: WidgetType, block = false) => {
    if (to > from) result.push(Decoration.replace({ widget, block }).range(from, to));
  };
  const lineStyle = (pos: number, name: string, n?: number) =>
    result.push(
      Decoration.line({
        class: "md-" + name,
        attributes: n ? { "data-line": String(n) } : undefined,
      }).range(doc.lineAt(pos).from),
    );
  syntaxTree(state).iterate({
    enter(ref) {
      const { from, to, name, node } = ref;
      const active = focused && main.to >= from && main.from <= to;
      const first = doc.lineAt(from);
      const last = doc.lineAt(to);
      if (name === "FencedCode" || name === "DisplayMath" || name === "Table") {
        const lang = node.getChild("CodeInfo");
        const info = lang ? state.sliceDoc(lang.from, lang.to).split(/\s/)[0] : "";
        const math = name === "DisplayMath";
        const closed =
          name === "Table" ||
          (last.number > first.number &&
            (math ? /^\$\$\s*$/.test(last.text) : node.lastChild?.name === "CodeMark"));
        if (
          !active &&
          closed &&
          (info === "mermaid" || name !== "FencedCode") &&
          from === first.from &&
          to === last.to
        ) {
          replace(
            from,
            to,
            new Preview(state.sliceDoc(from, to), name === "Table" ? 1 : first.length + 1, true),
            true,
          );
          return false;
        }
        for (let i = first.number; i <= last.number; i++) {
          const inside = i > first.number && (!closed || i < last.number);
          lineStyle(
            doc.line(i).from,
            inside ? "code" : "fence",
            inside && numbered && name === "FencedCode" ? i - first.number : undefined,
          );
        }
        if (name === "FencedCode" && from === first.from && /^(`{3,}|~{3,})/.test(first.text)) {
          const code =
            first.number === last.number
              ? ""
              : state.sliceDoc(first.to + 1, closed ? Math.max(first.to + 1, last.from - 1) : to);
          const tools = new CodeTools(info, numbered, code);
          if (!active) replace(from, first.to, tools);
          else result.push(Decoration.widget({ widget: tools, side: 1 }).range(first.to));
          if (closed && !active) replace(last.from, last.to);
        }
        return false;
      }
      if (name === "InlineMath" || name === "Image" || name === "HorizontalRule") {
        if (!active && first.number === last.number)
          replace(from, to, new Preview(state.sliceDoc(from, to), 1, false));
        return false;
      }
      if (name.startsWith("ATXHeading")) {
        lineStyle(from, "h" + name.slice(-1));
        if (!active && node.firstChild) replace(from, Math.min(to, node.firstChild.to + 1));
      }
      if (name === "QuoteMark") {
        lineStyle(from, "quote");
        if (!active) replace(from, to);
      }
      if (name === "ListMark" && !active && to - from === 1) replace(from, to, new Label("•"));
      if (name === "TaskMarker" && !active)
        replace(from, to, new Label(state.sliceDoc(from, to) === "[ ]" ? "☐" : "☑"));
      if (marks[name]) {
        result.push(Decoration.mark({ class: "md-" + marks[name] }).range(from, to));
        const start = node.firstChild,
          end = name === "Link" ? node.getChildren("LinkMark")[1] : node.lastChild;
        if (!active && start && end && start.to <= end.from) {
          replace(from, start.to);
          replace(end.from, to);
        }
      }
    },
  });
  return Decoration.set(result, true);
}

const rendering = StateField.define({
  create(state) {
    return {
      focused: false,
      numbered: false,
      items: decorate(state, false, false),
    };
  },
  update(prev, tr) {
    let { focused, numbered } = prev;
    // Programmatic focus can precede the browser focus event when inserting a block.
    if (tr.docChanged && tr.selection && !tr.state.readOnly) focused = true;
    for (const e of tr.effects) {
      if (e.is(editorFocus)) focused = e.value;
      if (e.is(numbers)) numbered = !numbered;
    }
    if (
      !tr.docChanged &&
      !tr.selection &&
      focused === prev.focused &&
      numbered === prev.numbered &&
      syntaxTree(tr.state) === syntaxTree(tr.startState)
    )
      return prev;
    return { focused, numbered, items: decorate(tr.state, focused, numbered) };
  },
  provide: (field) => EditorView.decorations.from(field, (s) => s.items),
});
export const live = [rendering, EditorView.focusChangeEffect.of((_, on) => editorFocus.of(on))];
