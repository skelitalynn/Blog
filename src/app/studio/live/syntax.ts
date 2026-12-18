import type { MarkdownConfig } from "@lezer/markdown";
import type { EditorState } from "@codemirror/state";
import { syntaxTree } from "@codemirror/language";

export const formulas: MarkdownConfig = {
  defineNodes: [{ name: "DisplayMath", block: true }, "InlineMath"],
  parseBlock: [
    {
      name: "DisplayMath",
      endLeaf(_cx, line) {
        return /^\$\$\s*$/.test(line.text);
      },
      parse(cx, line) {
        if (!/^\$\$\s*$/.test(line.text)) return false;
        const from = cx.lineStart;
        while (cx.nextLine()) {
          if (/^\$\$\s*$/.test(line.text)) {
            cx.nextLine();
            break;
          }
        }
        cx.addElement(cx.elt("DisplayMath", from, cx.prevLineEnd()));
        return true;
      },
    },
  ],
  parseInline: [
    {
      name: "InlineMath",
      parse(cx, next, pos) {
        if (next !== 36) return -1;
        const size = cx.char(pos + 1) === 36 ? 2 : 1;
        const end = cx.text.indexOf("$".repeat(size), pos + size - cx.offset);
        if (end <= pos + size - cx.offset || cx.text.slice(pos - cx.offset, end).includes("\n"))
          return -1;
        return cx.addElement(cx.elt("InlineMath", pos, cx.offset + end + size));
      },
    },
  ],
};

export function literal(state: EditorState, pos: number) {
  let node = syntaxTree(state).resolve(pos, -1);
  for (;;) {
    if (["FencedCode", "CodeBlock", "InlineCode", "InlineMath", "DisplayMath"].includes(node.name))
      return true;
    if (!node.parent) return false;
    node = node.parent;
  }
}

export const blocks = [
  ["段落", "paragraph", ""],
  ["一级标题", "h1", "# "],
  ["二级标题", "h2", "## "],
  ["三级标题", "h3", "### "],
  ["代码块", "code", "```\n\n```\n"],
  ["公式块", "math latex", "$$\n\n$$\n"],
  ["行内公式", "inline math", "$$"],
  ["引用", "quote", "> "],
  ["无序列表", "bullet", "- "],
  ["有序列表", "ordered", "1. "],
  ["任务列表", "task", "- [ ] "],
  ["表格", "table", "| 列一 | 列二 |\n| --- | --- |\n| 内容 | 内容 |\n"],
  ["流程图", "mermaid", "```mermaid\nflowchart LR\n  A --> B\n```\n"],
  ["图片", "image", ""],
  ["分隔线", "divider", "---\n"],
] as const;

export function blockCursor(value: string) {
  if (value === "$$") return 1;
  if (value.startsWith("|")) return 2;
  if (value.startsWith("```") || value.startsWith("$$")) return value.indexOf("\n") + 1;
  return value.length;
}
