import { StateEffect, StateField, type EditorState, type Range } from "@codemirror/state";
import { Decoration, EditorView, WidgetType, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { syntaxTree } from "@codemirror/language";
import { createRoot, type Root } from "react-dom/client";
import { plainEdit, layoutWindow, type LineWindow } from "./window";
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
    readonly codeLength: number,
  ) {
    super();
  }
  eq(other: CodeTools) {
    return (
      this.lang === other.lang &&
      this.numbered === other.numbered &&
      this.codeLength === other.codeLength
    );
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
        const start = view.state.doc.lineAt(view.posAtDOM(el)).to + 1;
        const code = this.codeLength ? view.state.sliceDoc(start, start + this.codeLength) : "";
        await navigator.clipboard.writeText(code);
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

function decorate(state: EditorState, focused: boolean, numbered: boolean, window: LineWindow) {
  const {
    doc,
    selection: { main },
  } = state;
  // The active syntax nodes stay identical inside this interval. Moving the
  // caret there does not change which delimiters and previews are visible.
  let min = 0,
    max = main.empty ? doc.length : -1;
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
    from: doc.line(window.first).from,
    to: doc.line(window.last).to,
    enter(ref) {
      const { from, to, name } = ref;
      if (to < main.head) min = Math.max(min, to + 1);
      else if (from > main.head) max = Math.min(max, from - 1);
      else {
        min = Math.max(min, from);
        max = Math.min(max, to);
      }
      const active = focused && main.to >= from && main.from <= to;

      if (name === "FencedCode" || name === "DisplayMath" || name === "Table") {
        const first = doc.lineAt(from);
        const last = doc.lineAt(to);
        const node = ref.node;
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
        for (
          let i = Math.max(first.number, window.first);
          i <= Math.min(last.number, window.last);
          i++
        ) {
          const inside = i > first.number && (!closed || i < last.number);
          lineStyle(
            doc.line(i).from,
            inside ? "code" : "fence",
            inside && numbered && name === "FencedCode" ? i - first.number : undefined,
          );
        }
        if (name === "FencedCode" && from === first.from && /^(`{3,}|~{3,})/.test(first.text)) {
          const end = closed ? last.from - 1 : to;
          const tools = new CodeTools(info, numbered, Math.max(0, end - first.to - 1));
          if (!active) replace(from, first.to, tools);
          else result.push(Decoration.widget({ widget: tools, side: 1 }).range(first.to));
          if (closed && !active) replace(last.from, last.to);
        }
        return false;
      }
      if (name === "InlineMath" || name === "Image" || name === "HorizontalRule") {
        if (!active && doc.lineAt(from).to >= to)
          replace(from, to, new Preview(state.sliceDoc(from, to), 1, false));
        return false;
      }
      if (name.startsWith("ATXHeading")) {
        lineStyle(from, "h" + name.slice(-1));
        const marker = ref.node.firstChild;
        if (!active && marker) replace(from, Math.min(to, marker.to + 1));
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
        const node = ref.node;
        const start = node.firstChild,
          end = name === "Link" ? node.getChildren("LinkMark")[1] : node.lastChild;
        if (!active && start && end && start.to <= end.from) {
          replace(from, start.to);
          replace(end.from, to);
        }
      }
    },
  });
  return { items: Decoration.set(result, true), min, max, window, focused, numbered };
}

const viewport = StateEffect.define<LineWindow>();
const rendering = StateField.define({
  create(state) {
    return decorate(state, false, false, layoutWindow(state.doc, 0, 0));
  },
  update(prev, tr) {
    let { focused, numbered, window } = prev;
    if (window.last > tr.newDoc.lines)
      window = { first: Math.min(window.first, tr.newDoc.lines), last: tr.newDoc.lines };
    // Programmatic focus can precede the browser focus event when inserting a block.
    if (tr.docChanged && tr.selection && !tr.state.readOnly) focused = true;
    for (const e of tr.effects) {
      if (e.is(editorFocus)) focused = e.value;
      if (e.is(numbers)) numbered = !numbered;
      if (e.is(viewport)) window = e.value;
    }
    const cursor = tr.newSelection.main;
    if (
      window === prev.window &&
      focused === prev.focused &&
      numbered === prev.numbered &&
      plainEdit(tr)
    ) {
      return {
        ...prev,
        items: prev.items.map(tr.changes),
        min: tr.changes.mapPos(prev.min, -1),
        max: tr.changes.mapPos(prev.max, 1),
      };
    }
    if (
      !tr.docChanged &&
      window === prev.window &&
      (!tr.selection || (cursor.empty && cursor.head >= prev.min && cursor.head <= prev.max)) &&
      focused === prev.focused &&
      numbered === prev.numbered &&
      syntaxTree(tr.state) === syntaxTree(tr.startState)
    )
      return prev;
    return decorate(tr.state, focused, numbered, window);
  },
  provide: (field) => EditorView.decorations.from(field, (s) => s.items),
});
// Block replacements affect height, so CodeMirror requires them to be
// supplied by a state field. Feed viewport changes back outside view.update.
const trackViewport = ViewPlugin.fromClass(
  class {
    private frame = 0;
    constructor(private view: EditorView) {
      this.schedule();
    }
    update(update: ViewUpdate) {
      if (update.viewportChanged || update.docChanged) this.schedule();
    }
    private schedule() {
      if (this.frame) return;
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        const {
          state,
          viewport: { from, to },
        } = this.view;
        const current = state.field(rendering).window;
        const next = layoutWindow(state.doc, from, to, current);
        if (next !== current) this.view.dispatch({ effects: viewport.of(next) });
      });
    }
    destroy() {
      cancelAnimationFrame(this.frame);
    }
  },
);
export const live = [
  rendering,
  trackViewport,
  EditorView.focusChangeEffect.of((_, on) => editorFocus.of(on)),
];
