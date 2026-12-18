import { unified } from "unified";
import parse from "remark-parse";
import gfm from "remark-gfm";
import math from "remark-math";
import { visit } from "unist-util-visit";
import { readBytes } from "./files";
import { StudioError } from "./model";

const parser = unified().use(parse).use(gfm).use(math);
export function pictures(body: string) {
  const tree = parser.parse(body);
  const defs = new Map<string, string>();
  const urls = new Set<string>();
  visit(tree, "definition", (node) => {
    if (!defs.has(node.identifier)) defs.set(node.identifier, node.url);
  });
  visit(tree, (node) => {
    if (node.type === "image") urls.add(node.url);
    if (node.type === "imageReference") urls.add(defs.get(node.identifier) ?? "");
  });
  const managed: string[] = [],
    external: string[] = [];
  for (const url of urls) {
    if (url.startsWith("/api/studio/images/")) {
      const id = url.slice("/api/studio/images/".length);
      if (!/^[a-f0-9-]{36}$/.test(id)) throw new StudioError("图片地址无效，请移除后重试。");
      managed.push(id);
    } else external.push(url);
  }
  return { managed, external };
}
export const imagePath = (id: string) => "images/" + id + ".webp";
export async function imageData(id: string) {
  const file = await readBytes(imagePath(id));
  if (!file) throw new StudioError("缺少图片 " + id + "，请重新上传或移除。");
  return file.bytes;
}
