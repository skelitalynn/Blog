import { NextRequest } from "next/server";
import { z } from "zod";
import { authorized, sessionName } from "@/studio/auth";
import { publicImage } from "@/studio/storage";
import { imagePath } from "@/studio/assets";
import { readBytes } from "@/studio/files";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest, { params: { id } }: { params: { id: string } }) {
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
  };
  if (
    z.uuid().safeParse(id).success &&
    ((await publicImage(id)) || (await authorized(req.cookies.get(sessionName)?.value)))
  ) {
    const image = await readBytes(imagePath(id));
    if (image)
      return new Response(new Uint8Array(image.bytes), {
        headers: { ...headers, "Content-Type": "image/webp" },
      });
  }
  return new Response(null, { status: 404, headers });
}
