"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { Message } from "./guestbook-loader";
import { sprite } from "./pet/sprite";
import css from "./guestbook.module.css";

const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

type Props = {
  admin: boolean;
  close: () => void;
  entries?: Message[];
  failed: boolean;
  retry: () => void;
  save: (command: object) => Promise<void>;
};

export default function Guestbook({ admin, close, entries, failed, retry, save }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState("");

  useLayoutEffect(() => {
    dialog.current?.showModal();
    if (!admin) dialog.current?.focus({ preventScroll: true });
  }, [admin]);

  async function submit(command: object, form?: HTMLFormElement) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      await save(command);
      if (!admin) setNotice("Sent for review.");
      form?.reset();
      setEditing("");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className={admin ? css.book : `${css.book} ${css.publicBook}`}
      onClose={close}
      aria-labelledby="book-title"
    >
      <div className={css.header}>
        <h2 id="book-title">{admin ? "留言管理" : "Guestbook"}</h2>
        {!admin && (
          <span
            aria-hidden="true"
            className={css.apple}
            style={{
              backgroundImage: `url(${sprite.url})`,
              backgroundSize: `${sprite.frames * 100}% ${sprite.rows * 100}%`,
              backgroundPosition: `100% ${(100 * sprite.actions.waving[0]) / (sprite.rows - 1)}%`,
            }}
          />
        )}
        <button onClick={() => dialog.current?.close()} aria-label={admin ? "关闭" : "Close guestbook"}>
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          >
            <path d="M4 4l12 12M16 4 4 16" />
          </svg>
        </button>
      </div>
      {!admin && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            void submit(Object.fromEntries(new FormData(form)), form);
          }}
        >
          <textarea
            name="message"
            aria-label="Message"
            maxLength={500}
            required
            rows={3}
            placeholder="Leave a message…"
          />
          <div className={css.signature}>
            <input name="name" aria-label="Nickname" maxLength={24} placeholder="Name (optional)" />
            <button className={css.send} disabled={busy}>
              Send
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M2 8h12m-5-5 5 5-5 5" />
              </svg>
            </button>
          </div>
        </form>
      )}
      <p role="status">{notice || (busy ? "…" : "")}</p>
      {failed ? (
        <p role="alert" className={css.error}>
          {admin ? "读取失败" : "Unable to load guestbook."}{" "}
          <button onClick={retry}>{admin ? "重试" : "Retry"}</button>
        </p>
      ) : !entries ? (
        <div className={css.loading} role="status" aria-label={admin ? "读取中" : "Loading messages"} />
      ) : admin && !entries.length ? (
        <p>暂无留言</p>
      ) : null}
      {entries?.map((e) => (
        <article key={e.id}>
          <header>
            <strong>{e.name || (admin ? "匿名" : "Anonymous")}</strong>
            <time dateTime={new Date(e.created).toISOString()}>
              {admin ? new Date(e.created).toISOString().slice(0, 10) : date.format(e.created)}
            </time>
            {admin && <small>{e.approved ? "已公开" : "待审核"}</small>}
          </header>
          <p>{e.message}</p>
          {e.reply && (
            <blockquote>
              <strong>Skelita Lynn</strong>
              <p>{e.reply}</p>
            </blockquote>
          )}
          {admin && (
            <>
              <div className={css.actions}>
                {!e.approved && (
                  <button disabled={busy} onClick={() => submit({ op: "approve", id: e.id })}>
                    审核通过
                  </button>
                )}
                <button disabled={busy} onClick={() => setEditing(editing === e.id ? "" : e.id)}>
                  {editing === e.id ? "取消" : "回复"}
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    if (confirm("删除这条留言及回复？")) void submit({ op: "delete", id: e.id });
                  }}
                >
                  删除
                </button>
              </div>
              {editing === e.id && (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void submit({
                      op: "reply",
                      id: e.id,
                      reply: new FormData(event.currentTarget).get("reply"),
                    });
                  }}
                >
                  <textarea
                    name="reply"
                    aria-label="回复内容"
                    defaultValue={e.reply}
                    required
                    maxLength={500}
                  />
                  <button disabled={busy}>保存回复</button>
                </form>
              )}
            </>
          )}
        </article>
      ))}
    </dialog>
  );
}
