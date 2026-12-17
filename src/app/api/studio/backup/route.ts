import { NextRequest } from "next/server";
import { authorized, sessionName } from "@/studio/auth";
import { archive } from "@/studio/backup";
import { readLibrary } from "@/studio/storage";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
export async function GET(req: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!(await authorized(req.cookies.get(sessionName)?.value)))
    return new Response(null, { status: 401, headers });
  return new Response(archive((await readLibrary()).data), {
    headers: {
      ...headers,
      "Content-Type": "application/zip",
      "Content-Disposition":
        'attachment; filename="studio-' + new Date().toISOString().slice(0, 10) + '.zip"',
    },
  });
}
