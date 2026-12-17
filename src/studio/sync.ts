import { mirror, MirrorConflict, type Graph } from "./mirror";
import { privateFile } from "./files";

type Status = "pending" | "synced" | "conflict" | "failed";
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
  const graph: Graph = async (query, variables) => {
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
    if (!res.ok) throw new Error();
    const value = await res.json();
    if (value.errors) throw new Error();
    return value.data;
  };
  try {
    await status.update(() => ({ state: "pending", attempt }));
    let state: Status = "synced";
    try {
      await mirror(graph);
    } catch (e) {
      state = e instanceof MirrorConflict ? "conflict" : "failed";
    }
    return (await status.update((current) => (current.attempt === attempt ? { state, attempt } : current)))
      .state;
  } catch {
    return "failed";
  }
}
