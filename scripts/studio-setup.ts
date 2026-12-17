import { open } from "node:fs/promises";
import { resolve } from "node:path";
import { provision } from "../src/studio/auth";
import { StudioError } from "../src/studio/model";

async function main() {
  const target = process.argv[2];
  const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").origin;
  if (!target || resolve(target).startsWith(process.cwd() + "/")) throw new StudioError("请指定仓库外的私人 HTML 文件路径。");
  if (process.env.BLOB_READ_WRITE_TOKEN ? origin !== "https://skelita.com" : !origin.startsWith("http://localhost:"))
    throw new StudioError("站点与存储环境不匹配。");
  const file = await open(target, "wx", 0o600);
  try {
    const token = await provision();
    await file.writeFile(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Studio · 首次设置</title>
<style>body{font:17px/1.8 system-ui;max-width:28em;margin:15vh auto;padding:24px}a{display:inline-block;background:#171717;color:white;padding:.6em 1.5em;border-radius:8px;text-decoration:none}</style>
<h1>Skelita · Studio</h1><p>这是你的私人设置入口。链接有效期为 7 天，设好密码后自动失效。请勿转发。</p>
<a rel="noreferrer" href="${origin}/studio#setup=${token}">设置我的登录密码</a><p>以后访问 ${origin}/studio，输入密码即可登录。</p></html>`);
  } finally { await file.close(); }
  console.log("已生成私人设置入口。请在本地浏览器打开文件。");
}
main().catch(error => {
  console.error(error instanceof StudioError ? error.message : "生成失败，请检查文件名、项目授权及存储配置。");
  process.exitCode = 1;
});
