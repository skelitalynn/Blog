import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { bundledPosts } from "@/content/api";
import { authorized, sessionName, login, lifetime } from "@/studio/auth";
import { mutation, sourceUrl, StudioError } from "@/studio/model";
import { save, readLibrary } from "@/studio/storage";
import { importSource } from "@/studio/fetch";
import { generate, model, writingInput } from "@/studio/write";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}
const writing = z.object({
  source: sourceUrl, text: z.string().trim().min(40).max(100000),
});
const options = { httpOnly: true, sameSite: "strict" as const, path: "/api/studio", secure: !!process.env.VERCEL };

export async function POST(req: NextRequest) {
  const origin = process.env.VERCEL ? process.env.NEXT_PUBLIC_SITE_URL : req.nextUrl.origin;
  if (!origin || req.headers.get("origin") !== new URL(origin).origin ||
      req.headers.get("content-type") !== "application/json" || req.headers.get("x-studio") !== "1")
    return reply({ error: "请在本站打开 Studio。" }, 403);
  if (Number(req.headers.get("content-length")) > 800000) return reply({ error: "请求过大。" }, 413);
  try {
    const input = await req.json();
    if (input?.action === "login") {
      const token = login(z.string().max(200).parse(input.key));
      if (!token) return reply({ error: "口令无效或后台未配置。" }, 401);
      const res = reply({ ok: true });
      res.cookies.set(sessionName, token, { ...options, maxAge: lifetime });
      return res;
    }
    if (input?.action === "logout") {
      const res = reply({ ok: true });
      res.cookies.set(sessionName, "", { ...options, maxAge: 0 });
      return res;
    }
    if (!authorized(req.cookies.get(sessionName)?.value)) return reply({ error: "请先登录。" }, 401);
    if (input.action === "read") {
      return reply({ library: (await readLibrary()).data, model, enabled: process.env.STUDIO_AI_ENABLED === "1" });
    }
    if (input.action === "extract") return reply(await importSource(sourceUrl.parse(input.source)));
    if (input.action === "generate" || input.action === "prompt") {
      const { source, text } = writing.parse(input);
      const { data } = await readLibrary();
      if (input.action === "prompt") {
        return reply({ prompt: writingInput(source, text, data.settings).map(m => m.content).join("\n\n") });
      }
      if (input.consent !== true) throw new StudioError("请先确认发送范围。");
      return reply(await generate(source, text, data.settings));
    }
    const command = mutation.parse(input);
    const reserved = command.action === "publish" ? (await bundledPosts()).map(p => p.slug) : [];
    const library = await save(z.number().int().nonnegative().parse(input.revision), command, reserved);
    if (command.action === "publish") revalidateTag("published");
    return reply({ library });
  } catch (error) {
    if (error instanceof StudioError) return reply({ error: error.message }, 409);
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return reply({ error: "请检查链接、网址格式和输入长度。" }, 400);
    return reply({ error: "操作未完成，请检查网络或存储后重试。编辑内容仍保留在当前页面。" }, 503);
  }
}
