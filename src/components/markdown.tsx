"use client";

import { useRef, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import math from "remark-math";
import katex from "rehype-katex";
import { Diagram } from "./diagram";
import highlight from "rehype-highlight";
import slug from "rehype-slug";
import { toString } from "hast-util-to-string";
import type { Root, Element } from "hast";

function contents() {
  return (tree: Root) => {
    const headings = tree.children.filter((n): n is Element =>
      n.type === "element" && ["h2", "h3"].includes(n.tagName));
    if (headings.length < 2) return;
    tree.children.unshift({
      type: "element", tagName: "nav", properties: { ariaLabel: "Contents" },
      children: headings.map(h => ({
        type: "element", tagName: "a",
        properties: { href: "#" + h.properties.id, className: [h.tagName] },
        children: [{ type: "text", value: toString(h) }],
      })),
    });
  };
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLPreElement>(null);
  const [label, setLabel] = useState("Copy");
  async function copy() {
    try {
      await navigator.clipboard.writeText(ref.current?.textContent ?? "");
      setLabel("Copied");
    } catch { setLabel("Select manually"); }
    setTimeout(() => setLabel("Copy"), 1800);
  }
  return <div className="relative">
    <button className="absolute right-3 top-2 text-xs text-muted hover:text-text" type="button" onClick={copy}>{label}</button>
    <pre ref={ref}>{children}</pre>
  </div>;
}

export function Markdown({ body }: { body: string }) {
  return <div className="prose-blog">
    <ReactMarkdown skipHtml remarkPlugins={[remarkGfm, math]}
      rehypePlugins={[[slug, { prefix: "section-" }], contents, [katex, { trust: false, maxSize: 20, maxExpand: 500 }], [highlight, {plainText: ["mermaid"]}]]}
      components={{
        pre: ({ node, children }) => {
          const code = node?.children[0];
          return code?.type === "element" && String(code.properties.className).includes("language-mermaid")
            ? <Diagram source={toString(code)} /> : <CodeBlock>{children}</CodeBlock>;
        },
        table: ({ children }) => <div className="overflow-auto"><table>{children}</table></div>,
        // Private images must bypass shared optimization caches and carry the Studio cookie.
        img: ({ alt, src }) => /^\/api\/studio\/images\/[a-f0-9-]{36}$/.test(src ?? "")
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={src} alt={alt ?? ""} loading="lazy" className="my-5 max-w-full rounded-lg" />
          : <a href={src} target="_blank" rel="noreferrer">{alt || "Image"} ↗</a>,
        a: ({ href, children }) => <a href={href} target={href?.startsWith("#") ? undefined : "_blank"} rel="noreferrer">{children}</a>,
      }}>{body}</ReactMarkdown>
  </div>;
}
