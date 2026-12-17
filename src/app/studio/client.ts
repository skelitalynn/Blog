import type { Library } from "@/studio/model";

export type SyncState = "permission" | "disabled" | "pending" | "failed" | "synced" | "conflict";
export type Result = {
  sync: SyncState;
  library: Library;
  enabled: boolean;
  model: string;
  nonce: string;
  source: string;
  title: string;
  body: string;
  text: string;
  kind: string;
  prompt: string;
};

export async function send(payload: object): Promise<Result> {
  const response = await fetch("/api/studio", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-Studio": "1" },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "操作未完成。");
  return result;
}
