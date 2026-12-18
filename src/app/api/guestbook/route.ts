import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Conflict } from "@/studio/files";
import { publicEntries, RateLimit, submitEntry } from "@/studio/guestbook";

export const dynamic = "force-dynamic";

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  try {
    return reply({ entries: await publicEntries() });
  } catch {
    return reply({ error: "Unable to load guestbook." }, 503);
  }
}

export async function POST(req: NextRequest) {
  const origin = process.env.VERCEL ? process.env.NEXT_PUBLIC_SITE_URL : req.nextUrl.origin;
  if (
    !origin ||
    req.headers.get("origin") !== new URL(origin).origin ||
    req.headers.get("content-type") !== "application/json"
  )
    return reply({ error: "Invalid request." }, 403);
  if (Number(req.headers.get("content-length")) > 4096) return reply({ error: "Message too long." }, 413);
  try {
    const body = await req.text();
    if (Buffer.byteLength(body) > 4096) return reply({ error: "Message too long." }, 413);
    const address = process.env.VERCEL ? req.headers.get("x-vercel-forwarded-for") : req.ip;
    await submitEntry(JSON.parse(body), address || "local");
    return reply({ ok: true }, 202);
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return reply({ error: "Use plain text up to 500 characters and a name up to 24." }, 400);
    if (error instanceof RateLimit) return reply({ error: "Please wait before posting again." }, 429);
    if (error instanceof Conflict) return reply({ error: "Please try again." }, 409);
    return reply({ error: "Unable to send. Please try later." }, 503);
  }
}
