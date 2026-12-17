import { mirror, publicSnapshot, MirrorConflict, type Graph } from "./mirror";
import { privateFile } from "./files";

class NotePermissionError extends Error {}
type Status = "permission" | "pending" | "synced" | "conflict" | "failed";
const status = privateFile<{ state: Status; attempt: string }>("note-sync", () => ({
  state: "pending",
  attempt: "",
}));
function configured() {
  return (
    !!process.env.STUDIO_NOTE_TOKEN?.trim() &&
    process.env.VERCEL_ENV === "production" &&
    process.env.NEXT_PUBLIC_SITE_URL === "https://skelita.com"
  );
}
export async function syncStatus() {
  if (!configured()) return "disabled";
  try {
    return (await status.read()).data.state;
  } catch {
    return "failed";
  }
}
export async function syncNote() {
  if (!configured()) return "disabled";
  const attempt = crypto.randomUUID();
  const signal = AbortSignal.timeout(30000);
  let stage = "status-start";
  const graph: Graph = async (query, variables) => {
    stage = query.startsWith("mutation") ? "commit" : query.includes("qualifiedName") ? "head" : "tree";
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal,
      headers: {
        Authorization: "Bearer " + process.env.STUDIO_NOTE_TOKEN!.trim(),
        "Content-Type": "application/json",
        "User-Agent": "skelita-studio",
      },
      body: JSON.stringify({ query, variables }),
    });
    if (!res.ok) {
      stage += "-http-" + res.status;
      if ([401, 403, 404].includes(res.status)) throw new NotePermissionError();
      throw new Error();
    }
    const value = await res.json();
    if (value.errors) {
      const kind = value.errors[0]?.type;
      stage +=
        "-" +
        (["FORBIDDEN", "NOT_FOUND", "UNAUTHORIZED", "UNPROCESSABLE", "RATE_LIMITED", "CONFLICT"].includes(
          kind,
        )
          ? kind
          : "graphql");
      if (["FORBIDDEN", "NOT_FOUND", "UNAUTHORIZED"].includes(kind)) throw new NotePermissionError();
      throw new Error();
    }
    stage += ":parse";
    return value.data;
  };
  try {
    await status.update(() => ({ state: "pending", attempt }));
    let state: Status = "synced";
    try {
      await mirror(graph, async () => {
        stage = "public-snapshot";
        const result = await publicSnapshot();
        stage = "files";
        return result;
      });
    } catch (e) {
      console.warn("Studio note sync stage:", stage);
      state =
        e instanceof NotePermissionError ? "permission" : e instanceof MirrorConflict ? "conflict" : "failed";
    }
    stage = "status-finish";
    return (await status.update((current) => (current.attempt === attempt ? { state, attempt } : current)))
      .state;
  } catch {
    console.warn("Studio note sync stage:", stage);
    return "failed";
  }
}
