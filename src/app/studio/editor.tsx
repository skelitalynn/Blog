"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { Markdown } from "@/components/markdown";
import type { Draft, Library, Mutation } from "@/studio/model";
import { send, type Result } from "./client";

type Props = {
  initial: Draft;
  fromUrl: boolean;
  library: Library;
  model: string;
  update(command: Mutation, revision?: number): Promise<Library>;
  close(published: boolean): void;
};

export default function Editor({ fromUrl, initial, library, model, update, close }: Props) {
  const [draft, setDraft] = useState(initial);
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"write" | "split" | "preview">("write");
  const [publish, setPublish] = useState(false);
  const [tags, setTags] = useState(initial.tags.join(", "));
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [selection, setSelection] = useState<{ x: number; y: number }>();
  function format(marker: string) {
    const el = bodyRef.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b, value } = el;
    const end = marker === "[" ? "](https://)" : marker;
    patch({ body: value.slice(0, a) + marker + value.slice(a, b) + end + value.slice(b) });
    setSelection(undefined);
    requestAnimationFrame(() => {
      el.focus();
      if (marker === "[") el.setSelectionRange(b + 3, b + 11);
      else el.setSelectionRange(a + marker.length, b + marker.length);
    });
  }
  const [importing, setImporting] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState("");
  const [review, setReview] = useState<Result>();
  const [candidate, setCandidate] = useState<{ id: string; title: string; body: string; source: string }>();
  const [uploadError, setUploadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState("");
  const revision = useRef(library.revision);
  const inFlight = useRef(false);
  const [saved, setSaved] = useState(initial);
  const live = library.published.find((p) => p.id === draft.id);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const unsaved = dirty || !!candidate || !!uploadError;
  const canPublish =
    !dirty &&
    !candidate &&
    !uploadError &&
    !saving &&
    library.drafts.some((d) => d.id === draft.id) &&
    !!draft.folder &&
    !!draft.title.trim() &&
    !!draft.body.trim();
  const patch = (values: Partial<Draft>) => {
    setDraft((old) => ({ ...old, ...values }));
    setMessage("");
    if (values.source !== undefined) setReview(undefined);
  };

  useEffect(() => {
    if (!unsaved && !saving && !busy) return;
    function guard(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    function guardLink(event: MouseEvent) {
      const link = (event.target as Element)?.closest?.("a");
      if (link && !link.target && !confirm("有未保存内容，仍要离开？")) event.preventDefault();
    }
    window.addEventListener("beforeunload", guard);
    document.addEventListener("click", guardLink, true);
    return () => {
      window.removeEventListener("beforeunload", guard);
      document.removeEventListener("click", guardLink, true);
    };
  }, [unsaved, saving, busy]);

  const persist = useCallback(async () => {
    if (inFlight.current || busy) return;
    inFlight.current = true;
    setSaving(true);
    setFailed("");
    try {
      const next = await update({ action: "save", draft }, revision.current);
      revision.current = next.revision;
      const canonical = next.drafts.find((d) => d.id === draft.id)!;
      setDraft((current) => (current === draft ? { ...canonical, title: draft.title } : current));
      setSaved({ ...canonical, title: draft.title });
    } catch (e) {
      setFailed((e instanceof Error ? e.message : "保存失败。") + " 输入仍在本页，请重试。");
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }, [draft, busy, update]);
  useEffect(() => {
    if (!dirty || busy || saving || failed) return;
    const timer = setTimeout(() => void persist(), 1200);
    return () => clearTimeout(timer);
  }, [dirty, busy, saving, failed, persist]);

  function insertImages(files: File[], position: number) {
    if (!files.length || busy) return;
    if (inFlight.current) {
      setUploadError("草稿正在保存，请稍后重新粘贴或拖放图片。");
      return;
    }
    run(async () => {
      setUploadError("");
      let body = draft.body;
      try {
        for (const file of files) {
          if (file.size > 3000000) throw new Error("单张图片最大 3 MB。");
          const response = await fetch("/api/studio/images", {
            method: "POST",
            headers: { "X-Studio": "1" },
            body: file,
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error);
          const md = "\n![图片](" + result.url + ")\n";
          if (body.length + md.length > 120000) throw new Error("正文过长。");
          body = body.slice(0, position) + md + body.slice(position);
          position += md.length;
          patch({ body });
        }
      } catch (e) {
        setUploadError((e instanceof Error ? e.message : "上传失败。") + " 请重新上传或移除失败项。");
      }
    });
  }

  async function run(operation: () => Promise<void>) {
    if (busy || inFlight.current) return;
    setBusy(true);
    setMessage("");
    try {
      await operation();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "请重试。");
    } finally {
      setBusy(false);
    }
  }
  async function extract() {
    const result = await send({ action: "extract", source: draft.source });
    setReview(undefined);
    setText(result.text);
    setMessage(result.kind + " 已提取 " + result.text.length + " 个字符。");
    return result.text;
  }
  async function write(action: "prompt" | "generate") {
    if (action === "generate" && !text) {
      await extract();
      setMessage("请核对提取的正文，移除私人信息后再点击生成初稿。");
      return;
    }
    if (action === "generate" && !review) {
      setReview(await send({ action: "review", source: draft.source, text }));
      return;
    }
    if (
      action === "generate" &&
      !confirm("确认将上方核对的公开链接与正文发送至 DeepSeek？可能产生费用，不含私人写作资料。")
    )
      return;
    if (action === "generate") setReview(undefined);
    const result = await send(
      action === "generate"
        ? {
            action,
            source: review!.source,
            text: review!.text,
            nonce: review!.nonce,
            consent: "public-source-only",
          }
        : { action, source: draft.source, text: text || (await extract()) },
    );
    if (action === "prompt") {
      try {
        await navigator.clipboard.writeText(result.prompt);
        setMessage("已复制含私人样文的提示，请仅粘贴到当前项目的 Codex 会话。");
      } catch {
        setCopiedPrompt(result.prompt);
        setMessage("请手动复制下方提示。");
      }
    } else {
      setCandidate({
        id: crypto.randomUUID(),
        title: result.title,
        body: result.body,
        source: review!.source,
      });
      setMessage("已生成初稿。核对后请保存。");
    }
  }

  return (
    <div lang="zh-CN" className={"studio editor " + mode}>
      <fieldset disabled={busy}>
        <div className="bar tools">
          <button
            className="quiet"
            disabled={saving}
            onClick={() => {
              if (!unsaved || confirm("未保存的内容会丢失，仍要返回？")) close(false);
            }}
          >
            ← 返回
          </button>
          <span className="push" aria-live="polite">
            {saving
              ? "正在保存…"
              : failed
                ? "保存失败"
                : dirty
                  ? "未保存"
                  : library.drafts.some((d) => d.id === draft.id)
                    ? "已保存"
                    : live
                      ? "已发布"
                      : "新草稿"}
          </span>
          <button className="quiet manual" disabled={saving} onClick={() => void persist()}>
            {failed ? "重试保存" : "保存草稿"}
          </button>
          <button className="quiet" onClick={() => setMode(mode === "preview" ? "write" : "preview")}>
            {mode === "preview" ? "编辑" : "预览"}
          </button>
          <button
            className="quiet split-toggle"
            aria-pressed={mode === "split"}
            onClick={() => setMode(mode === "split" ? "write" : "split")}
          >
            分屏
          </button>
          <button className="primary" aria-expanded={publish} onClick={() => setPublish(!publish)}>
            {publish ? "收起" : live ? "更新" : "发布"}
          </button>
        </div>
        {publish && (
          <section className="publishing">
            <div className="bar">
              <select
                aria-label="目标文件夹"
                value={draft.folder}
                onChange={(e) => patch({ folder: e.target.value })}
              >
                <option value="">选择文件夹</option>
                {library.folders.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
              <button
                disabled={saving}
                onClick={() => {
                  const folder = prompt("新文件夹名称")?.trim();
                  if (folder)
                    run(async () => {
                      await update({ action: "folder", folder });
                      patch({ folder });
                    });
                }}
              >
                新建文件夹
              </button>
              <input
                readOnly={!!live || !!library.paths?.[draft.id]}
                aria-label="文章网址"
                placeholder="网址后缀（可选）"
                value={draft.slug}
                onChange={(e) => patch({ slug: e.target.value })}
              />
            </div>
            <div className="bar mt-3">
              <input
                aria-label="标签"
                placeholder="标签，以逗号分隔"
                value={tags}
                onChange={(e) => {
                  setTags(e.target.value);
                  patch({
                    tags: Array.from(
                      new Set(
                        e.target.value
                          .split(/[,，]/)
                          .map((t) => t.trim())
                          .filter(Boolean),
                      ),
                    ),
                  });
                }}
              />
              <button
                className="primary"
                disabled={!canPublish}
                onClick={() => {
                  if (
                    !confirm(
                      `确认将《${draft.title}》公开发布到 skelita.com？\n文件夹：${draft.folder}\n仅发布已保存的标题和正文，来源和文件夹保持私有。`,
                    )
                  )
                    return;
                  run(async () => {
                    await update(
                      { action: "publish", id: draft.id, folder: draft.folder, confirmed: true },
                      revision.current,
                    );
                    close(true);
                  });
                }}
              >
                {live ? "确认更新" : "确认发布"}
              </button>
            </div>
            {!canPublish && (
              <p className="mt-2 text-muted">
                {!draft.folder
                  ? "请选择文件夹"
                  : !draft.title.trim() || !draft.body.trim()
                    ? "请补全标题与正文"
                    : candidate
                      ? "请先处理候选稿"
                      : uploadError
                        ? "请先处理图片"
                        : "等待保存"}
              </p>
            )}
          </section>
        )}
        {failed && <p role="alert">{failed}</p>}
        <details className="source" open={fromUrl}>
          <summary>从链接写作{draft.source && " · 已关联来源"}</summary>
          <div className="bar">
            <input
              type="url"
              aria-label="来源链接"
              placeholder="粘贴 ChatGPT、Claude 分享链接或网页地址"
              value={draft.source}
              onChange={(e) => {
                patch({ source: e.target.value.trim() });
                setText("");
                setCopiedPrompt("");
              }}
            />
            {/^https?:\/\//i.test(draft.source) && (
              <a href={draft.source} target="_blank" rel="noreferrer">
                原文 ↗
              </a>
            )}
            <button disabled={!draft.source || saving} onClick={() => run(extractOnly)}>
              提取正文
            </button>
          </div>
          <textarea
            aria-label="来源正文"
            rows={4}
            value={text}
            onChange={(e) => {
              setReview(undefined);
              setText(e.target.value);
              setCopiedPrompt("");
            }}
            placeholder="来源正文"
          />
          {review && (
            <div className="review">
              <strong>将发送给 DeepSeek · {review.model}</strong>
              <p>{review.source}</p>
              <pre>{review.text}</pre>
              <button onClick={() => setReview(undefined)}>取消发送</button>
            </div>
          )}
          <div className="bar">
            {model ? (
              <button
                className="primary"
                disabled={!draft.source || !!candidate || saving}
                onClick={() => run(() => write("generate"))}
              >
                {review ? "确认发送并生成" : "核对 DeepSeek 输入"}
              </button>
            ) : (
              <span>DeepSeek 尚未启用</span>
            )}
            <button disabled={!draft.source || saving} onClick={() => run(() => write("prompt"))}>
              复制给 Codex
            </button>
            <button onClick={() => setImporting((v) => !v)}>导入成稿</button>
          </div>
          {copiedPrompt && <textarea readOnly rows={5} aria-label="写作提示" value={copiedPrompt} />}
          {importing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const [title, ...body] = String(new FormData(e.currentTarget).get("article"))
                  .trim()
                  .split("\n");
                if (!title || !body.join("").trim()) return setMessage("需要标题与正文。");
                if (draft.body && !confirm("覆盖当前编辑内容？")) return;
                patch({ title: title.replace(/^#\s+/, ""), body: body.join("\n").trim() });
                setImporting(false);
              }}
            >
              <textarea name="article" rows={5} placeholder="第一行写标题，下一行起粘贴完整 Markdown 正文" />
              <button>写入编辑器</button>
            </form>
          )}
        </details>
        {candidate && (
          <section className="review">
            <strong>私人候选稿 · {candidate.title}</strong>
            <p>{candidate.source}</p>
            <Markdown body={candidate.body} />
            <div className="bar">
              <button
                className="primary"
                disabled={saving}
                onClick={() =>
                  run(async () => {
                    await update({ action: "save", draft: { ...candidate, tags: [], folder: "", slug: "" } });
                    setCandidate(undefined);
                    setMessage("已另存到草稿箱，原稿仍在当前编辑器。");
                  })
                }
              >
                另存为新草稿
              </button>
              <button
                onClick={() => {
                  setCandidate(undefined);
                  setMessage("");
                }}
              >
                放弃候选稿
              </button>
            </div>
          </section>
        )}
        <p role="status">{busy ? "正在处理…" : message}</p>
        {uploadError && (
          <p role="alert">
            {uploadError} <button onClick={() => setUploadError("")}>移除失败项</button>
          </p>
        )}
        <input
          className="title"
          placeholder="标题"
          aria-label="文章标题"
          maxLength={160}
          value={draft.title}
          onChange={(e) => patch({ title: e.target.value })}
        />
        <div className={"panes " + mode}>
          {selection && mode !== "preview" && (
            <div
              className="format"
              style={{ left: selection.x, top: selection.y }}
              onMouseDown={(e) => e.preventDefault()}
            >
              {["**", "*", "`", "["].map((marker, i) => (
                <button
                  key={marker}
                  aria-label={["加粗", "斜体", "代码", "链接"][i]}
                  onClick={() => format(marker)}
                >
                  {["B", "𝘐", "<>", "↗"][i]}
                </button>
              ))}
            </div>
          )}
          <textarea
            ref={bodyRef}
            onBlur={() => setSelection(undefined)}
            onSelect={(e) => {
              const el = e.currentTarget;
              if (el.selectionStart === el.selectionEnd) setSelection(undefined);
            }}
            onMouseUp={(e) => {
              const el = e.currentTarget,
                r = el.getBoundingClientRect();
              if (el.selectionEnd > el.selectionStart)
                setSelection({
                  x: Math.max(0, Math.min(r.width - 160, e.clientX - r.left - 72)),
                  y: e.clientY - r.top - 56,
                });
            }}
            onScroll={() => setSelection(undefined)}
            onKeyDown={(e) => {
              if (!(e.ctrlKey || e.metaKey)) return;
              const key = e.key.toLowerCase();
              if (key === "s") {
                e.preventDefault();
                void persist();
              }
              if (["b", "i", "k"].includes(key)) {
                e.preventDefault();
                format(key === "b" ? "**" : key === "i" ? "*" : "[");
              }
            }}
            aria-label="Markdown 正文"
            onPaste={(e) => {
              const files = Array.from(e.clipboardData.files);
              if (files.length) {
                e.preventDefault();
                insertImages(files, e.currentTarget.selectionStart);
              }
            }}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes("Files")) e.preventDefault();
            }}
            onDrop={(e) => {
              if (e.dataTransfer.files.length) {
                e.preventDefault();
                insertImages(Array.from(e.dataTransfer.files), e.currentTarget.selectionStart);
              }
            }}
            placeholder="开始写作…"
            value={draft.body}
            maxLength={120000}
            onChange={(e) => patch({ body: e.target.value })}
          />
          <section aria-label="实时预览">
            <Markdown body={draft.body} />
          </section>
        </div>
      </fieldset>
    </div>
  );

  async function extractOnly() {
    await extract();
  }
}
