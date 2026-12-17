import { lookup } from "node:dns/promises";
import { request as http } from "node:http";
import { request as https } from "node:https";
import ipaddr from "ipaddr.js";
import { sourceUrl, StudioError } from "./model";
import { extract, sourceKind } from "./extract";

export function publicAddress(address: string) {
  const ip = ipaddr.process(address);
  return ip.range() === "unicast" && (ip.kind() === "ipv4" || ip.match(ipaddr.parse("2000::"), 3));
}

async function read(url: URL, signal: AbortSignal): Promise<{ next: string } | { html: string }> {
  if (url.port || !sourceUrl.safeParse(url.href).success) throw new StudioError("仅支持公开网页的标准端口。");
  const addresses = await lookup(url.hostname.replace(/^\[|\]$/g, ""), { all: true });
  if (!addresses.length || !addresses.every(a => publicAddress(a.address))) throw new StudioError("只允许读取公开网页。");
  const target = addresses.find(a => a.family === 4) || addresses[0];
  return new Promise((resolve, reject) => {
    const request = url.protocol === "https:" ? https : http;
    const req = request(url, {
      agent: false, signal, family: target.family,
      lookup: (_, __, callback) => callback(null, target.address, target.family),
      headers: {
        "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 SkelitaBlog/1.0",
        Accept: "text/html,application/xhtml+xml", "Accept-Encoding": "identity",
      },
    }, res => {
      const status = res.statusCode || 0;
      if (status >= 300 && status < 400 && res.headers.location) {
        resolve({ next: res.headers.location });
        res.destroy();
        return;
      }
      if (status !== 200 || !/^(text\/html|application\/xhtml\+xml)/i.test(res.headers["content-type"] || "")) {
        reject(new StudioError("未能读取公开网页，请检查权限或粘贴原文。"));
        res.destroy();
        return;
      }
      let size = 0;
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > 8_000_000) res.destroy(new StudioError("页面过大，请手动粘贴正文。"));
        else chunks.push(chunk);
      });
      res.on("error", reject);
      res.on("end", () => resolve({ html: Buffer.concat(chunks).toString("utf8") }));
    });
    req.on("error", reject);
    req.end();
  });
}

export async function importSource(address: string) {
  const original = new URL(sourceUrl.parse(address));
  let url = original;
  const signal = AbortSignal.timeout(20000);
  for (let i = 0; i < 5; i++) {
    const page = await read(url, signal);
    if ("html" in page) return extract(page.html, sourceKind(original) === "Web" ? url.href : original.href);
    url = new URL(page.next, url);
  }
  throw new StudioError("重定向过多，请直接使用原文链接。");
}
