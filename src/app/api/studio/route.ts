import { NextRequest, NextResponse } from "next/server";

import { z } from "zod";
import { authorized, controlsName, issueControls, sessionName, login, lifetime, setupPassword } from "@/studio/auth";
import { mutation, sourceUrl, StudioError } from "@/studio/model";
import { syncStatus, syncNote } from "@/studio/sync";
import { moderate } from "@/studio/guestbook";
import { saveProjects } from "@/studio/projects";
import { save, readLibrary } from "@/studio/storage";
import { importSource } from "@/studio/fetch";
import { generate, enabled, model, review, writingInput } from "@/studio/write";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

function reply(data: unknown, status = 200) {
  const headers = { "Cache-Control": "private, no-store", "Content-Type": "application/json" };
  if (data && typeof data === "object" && "library" in data) {
    // Library responses may exceed the platform limit for buffered responses.
    return new NextResponse(new Blob([JSON.stringify(data)]).stream(), { status, headers });
  }
  return NextResponse.json(data, { status, headers });
}
const writing = z.object({
  source: sourceUrl,
  text: z.string().trim().min(40).max(100000),
});
const options = {
  httpOnly: true,
  sameSite: "strict" as const,
  path: "/api/studio",
  secure: !!process.env.VERCEL,
};

export async function POST(req: NextRequest) {
  const origin = process.env.VERCEL ? process.env.NEXT_PUBLIC_SITE_URL : req.nextUrl.origin;
  if (
    !origin ||
    req.headers.get("origin") !== new URL(origin).origin ||
    req.headers.get("content-type") !== "application/json" ||
    req.headers.get("x-studio") !== "1"
  )
    return reply({ error: "请在本站打开 Studio。" }, 403);
  if (Number(req.headers.get("content-length")) > 800000) return reply({ error: "请求过大。" }, 413);
  try {
    const input = await req.json();
    const cookie = req.cookies.get(sessionName)?.value;
    if (input?.action === "login" || input?.action === "setup" || input?.action === "password") {
      const password = z.string().min(1).max(128).parse(input.password);
      if (input.action !== "login" && input.confirm !== password)
        throw new StudioError("两次输入的密码不一致。");
      let token;
      if (input.action === "setup") {
        token = await setupPassword(z.string().length(64).parse(input.setup), password);
      } else if (input.action === "password") {
        if (!cookie) return reply({ error: "请先登录。" }, 401);
        token = await login(z.string().min(1).max(128).parse(input.current), { session: cookie, password });
      } else {
        token = await login(password);
      }
      if (!token) return reply({ error: "密码错误或登录已失效。" }, 401);
      const controls = await issueControls(token);
      if (!controls) return reply({ error: "请重新登录。" }, 401);
      const res = reply({ ok: true });
      res.cookies.set(controlsName, controls.value, { ...options, path: "/", expires: controls.expires });
      res.cookies.set(sessionName, token, { ...options, maxAge: lifetime });
      return res;
    }
    if (input?.action === "logout") {
      const res = reply({ ok: true });
      res.cookies.set(controlsName, "", { ...options, path: "/", maxAge: 0 });
      res.cookies.set(sessionName, "", { ...options, maxAge: 0 });
      return res;
    }
    if (input?.action === "read") {
      // Existing sessions receive the display cookie when Studio next loads.
      const controls = await issueControls(cookie);
      if (!controls) return reply({ error: "请先登录。" }, 401);
      const res = reply({
        library: (await readLibrary()).data,
        model,
        enabled: enabled(),
        sync: await syncStatus(),
      });
      if (req.cookies.get(controlsName)?.value !== controls.value)
        res.cookies.set(controlsName, controls.value, { ...options, path: "/", expires: controls.expires });
      return res;
    }
    if (!(await authorized(cookie))) return reply({ error: "请先登录。" }, 401);
    if (input?.action === "guestbook") return reply({ entries: await moderate(input) });
    if (["saveProject", "deleteProject", "featureProjects"].includes(input?.action))
      return reply({ catalog: await saveProjects(input) });
    if (input.action === "syncNote") return reply({ sync: await syncNote() });
    if (input.action === "extract") return reply(await importSource(sourceUrl.parse(input.source)));
    if (input.action === "review" || input.action === "generate" || input.action === "prompt") {
      if (typeof input.text === "string" && input.text.length > 100000)
        throw new StudioError("来源超出 10 万字符，请缩短后重试。");
      const { source, text } = writing.parse(input);
      if (input.action === "prompt") {
        const { data } = await readLibrary();
        return reply({
          prompt: writingInput(source, text, data.settings)
            .map((m) => m.content)
            .join("\n\n"),
        });
      }
      if (input.action === "review") return reply(await review(cookie!, source, text));
      if (input.consent !== "public-source-only") throw new StudioError("请先确认发送范围。");
      return reply(await generate(cookie!, source, text, z.uuid().parse(input.nonce)));
    }
    const command = mutation.parse(input);
    const reserved =
      command.action === "publish"
        ? (await (await import("@/content/api")).bundledPosts()).map((p) => p.slug)
        : [];
    const mirror =
      command.action === "publish" ||
      command.action === "withdraw" ||
      (command.action === "delete" &&
        (await readLibrary(true)).data.published.some((p) => p.id === command.id));
    const library = await save(z.number().int().nonnegative().parse(input.revision), command, reserved);

    return reply({ library, sync: mirror ? await syncNote() : undefined });
  } catch (error) {
    if (error instanceof StudioError) return reply({ error: error.message }, 409);
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return reply({ error: "请检查链接、网址格式和输入长度。" }, 400);
    return reply({ error: "操作未完成，请检查网络或存储后重试。编辑内容仍保留在当前页面。" }, 503);
  }
}
