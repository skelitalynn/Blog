"use client";

import { useEffect, useState } from "react";
import type { Entry } from "@/studio/guestbook";

export type Message = Omit<Entry, "approved"> & { approved?: boolean };

// Warm just the UI on intent. Opening the dialog is what starts the data request.
export function prepareGuestbook() {
  void import("./guestbook").catch(() => {});
}

// Only the public GET can populate this snapshot. Never persist it across page loads.
let recent: { entries: Message[]; expires: number } | undefined;

async function request(admin: boolean, command?: object, signal?: AbortSignal) {
  const response = await fetch(admin ? "/api/studio" : "/api/guestbook", {
    method: command ? "POST" : "GET",
    headers: admin
      ? { "Content-Type": "application/json", "X-Studio": "1" }
      : { "Content-Type": "application/json" },
    body: command && JSON.stringify(admin ? { action: "guestbook", ...command } : command),
    signal,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data.entries as Message[] | undefined;
}

export default function Guestbook({ admin = false, close }: { admin?: boolean; close: () => void }) {
  const [view, setView] = useState<typeof import("./guestbook") | null>();
  const [entries, setEntries] = useState(() =>
    !admin && recent && recent.expires > Date.now() ? recent.entries : undefined,
  );
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Mount as soon as the chunk arrives, without waiting for a Suspense fallback.
  useEffect(() => {
    import("./guestbook").then(setView, () => setView(null));
  }, []);

  // Start the read alongside the dialog chunk. A closed dialog cannot update the next visit.
  useEffect(() => {
    const controller = new AbortController();
    request(admin, admin ? { op: "list" } : undefined, controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(items)) throw new Error("Missing guestbook entries");
        if (!admin) recent = { entries: items, expires: Date.now() + 60_000 };
        setEntries(items);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        if (!admin) recent = undefined;
        setEntries(undefined);
        setFailed(true);
      });
    return () => controller.abort();
  }, [admin, attempt]);

  async function save(command: object) {
    const items = await request(admin, command);
    if (admin) {
      recent = undefined;
      setEntries(items);
    }
  }

  if (view === undefined) return null;
  if (!view)
    return (
      <dialog open className="fixed inset-0 z-50 m-auto rounded-lg border bg-canvas p-5 text-text">
        {admin ? "留言管理加载失败" : "Unable to open guestbook."}{" "}
        <button onClick={close}>{admin ? "关闭" : "Close"}</button>
      </dialog>
    );
  const Dialog = view.default;
  return (
    <Dialog
      admin={admin}
      close={close}
      entries={entries}
      save={save}
      failed={failed}
      retry={() => {
        setFailed(false);
        setAttempt((n) => n + 1);
      }}
    />
  );
}
