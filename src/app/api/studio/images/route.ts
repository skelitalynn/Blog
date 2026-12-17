import sharp from "sharp";
import { NextRequest, NextResponse } from "next/server";
import { sessionName, authorized } from "@/studio/auth";
import { imagePath } from "@/studio/assets";
import { writeBytes } from "@/studio/files";
import { root } from "@/studio/storage";

export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const origin = process.env.VERCEL ? process.env.NEXT_PUBLIC_SITE_URL : req.nextUrl.origin;
  const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
  if (!origin || req.headers.get("origin") !== new URL(origin).origin || req.headers.get("x-studio") !== "1")
    return fail("请在本站上传图片。", 403);
  if (!(await authorized(req.cookies.get(sessionName)?.value))) return fail("请先登录。", 401);
  if ((await root.read()).data.frozen) return fail("迁移中，请稍后上传。", 409);
  if (Number(req.headers.get("content-length")) > 3000000) return fail("图片不能超过 3 MB。", 413);
  let bytes: Buffer;
  try {
    const raw = await req.arrayBuffer();
    if (raw.byteLength > 3000000) return fail("图片不能超过 3 MB。", 413);
    const image = sharp(Buffer.from(raw), { limitInputPixels: 16000000, failOn: "warning" });
    const info = await image.metadata();
    if (
      !["png", "jpeg", "webp"].includes(info.format) ||
      info.width > 8000 ||
      info.height > 8000 ||
      (info.pages ?? 1) > 1
    )
      throw Error();
    bytes = await image
      .rotate()
      .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 88 })
      .toBuffer();
    if (bytes.length > 3500000) return fail("请压缩图片后重试。");
  } catch {
    return fail("请使用有效的静态 PNG、JPEG 或 WebP，最大边长 8000，最多 1600 万像素。");
  }
  const id = crypto.randomUUID();
  try {
    await writeBytes(imagePath(id), bytes);
  } catch {
    return fail("图片未上传，请重试。", 503);
  }
  return NextResponse.json({ url: "/api/studio/images/" + id });
}
