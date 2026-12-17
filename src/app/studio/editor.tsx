"use client";

import { useEffect, useState } from "react";
import { Markdown } from "@/components/markdown";
import type { Draft, Library, Mutation } from "@/studio/model";
import { send } from "./client";

type Props = {
  initial: Draft;
  library: Library;
  model: string;
  update(command: Mutation): Promise<Library>;
  close(published: boolean): void;
};

export default function Editor({ initial, library, model, update, close }: Props) {
  const [draft, setDraft] = useState(initial);
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [importing, setImporting] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState("");
  const saved = library.drafts.find(d => d.id === draft.id);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const canPublish = !dirty && !!draft.folder && !!draft.title.trim() && !!draft.body.trim();
  const patch = (values: Partial<Draft>) => { setDraft(old => ({ ...old, ...values })); setMessage(""); };

  useEffect(() => {
    if (!dirty) return;
    function guard(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = true; }
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);

  async function run(operation: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setMessage("");
    try { await operation(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "请重试。"); }
    finally { setBusy(false); }
  }
  async function extract() {
    const result = await send({ action: "extract", source: draft.source });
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
    if (action === "generate" && !confirm("确认链接和正文均可公开，并通过 Vercel AI Gateway 发送给 " + model + "？不会附带私人写作设置。")) return;
    if (action === "generate" && draft.body && !confirm("生成成功后将替换当前编辑内容，是否继续？")) return;
    const result = await send({ action, source: draft.source, text: text || await extract(),
      consent: action === "generate" ? "public-source-only" : undefined });
    if (action === "prompt") {
      try {
        await navigator.clipboard.writeText(result.prompt);
        setMessage("已复制含私人样文的提示，请仅粘贴到当前项目的 Codex 会话。");
      } catch {
        setCopiedPrompt(result.prompt);
        setMessage("请手动复制下方提示。");
      }
    } else {
      patch({ title: result.title, body: result.body });
      setMessage("已生成初稿。核对后请保存。");
    }
  }

  return <div lang="zh-CN" className="studio editor">
    <fieldset disabled={busy}>
      <div className="bar">
        <button className="quiet" onClick={() => {
          if (!dirty || confirm("未保存的内容会丢失，仍要返回？")) close(false);
        }}>← 草稿箱</button>
        <span className="push">{dirty ? "未保存" : "已保存"}</span>
        <button onClick={() => run(async () => {
          const next = await update({ action: "save", draft });
          setDraft(next.drafts.find(d => d.id === draft.id)!);
          setMessage("已保存为私人草稿。");
        })}>保存草稿</button>
        <button className="primary" disabled={!canPublish} onClick={() => {
          if (!confirm(`确认将《${draft.title}》公开发布到 skelita.com？\n文件夹：${draft.folder}\n仅发布已保存的标题和正文，来源和文件夹保持私有。`)) return;
          run(async () => { await update({ action: "publish", id: draft.id, folder: draft.folder, confirmed: true }); close(true); });
        }}>发布</button>
      </div>
      <details className="source" open={!initial.body}>
        <summary>从链接写作{draft.source && " · 已关联来源"}</summary>
        <div className="bar">
          <input type="url" aria-label="来源链接" placeholder="粘贴 ChatGPT、Claude 分享链接或网页地址"
            value={draft.source} onChange={e => { patch({ source: e.target.value.trim() }); setText(""); setCopiedPrompt(""); }} />
          {/^https?:\/\//i.test(draft.source) && <a href={draft.source} target="_blank" rel="noreferrer">原文 ↗</a>}
          <button disabled={!draft.source} onClick={() => run(extractOnly)}>提取正文</button>
        </div>
        <textarea aria-label="来源正文" rows={4} value={text} onChange={e => { setText(e.target.value); setCopiedPrompt(""); }}
          placeholder="可自动提取，也可以粘贴正文。这里只用于本次写作，保存草稿时仅保留链接。" />
        <div className="bar">
          {model && <button className="primary" disabled={!draft.source} onClick={() => run(() => write("generate"))}>生成初稿</button>}
          <button disabled={!draft.source} onClick={() => run(() => write("prompt"))}>复制给 Codex</button>
          <button onClick={() => setImporting(v => !v)}>导入成稿</button>
        </div>
        {copiedPrompt && <textarea readOnly rows={5} aria-label="写作提示" value={copiedPrompt} />}
        {importing && <form onSubmit={e => {
          e.preventDefault();
          const [title, ...body] = String(new FormData(e.currentTarget).get("article")).trim().split("\n");
          if (!title || !body.join("").trim()) return setMessage("需要标题与正文。");
          if (draft.body && !confirm("覆盖当前编辑内容？")) return;
          patch({ title: title.replace(/^#\s+/, ""), body: body.join("\n").trim() });
          setImporting(false);
        }}>
          <textarea name="article" rows={5} placeholder="第一行写标题，下一行起粘贴完整 Markdown 正文" />
          <button>写入编辑器</button>
        </form>}
      </details>
      <p role="status">{busy ? "正在处理…" : message}</p>
      <input className="title" placeholder="文章标题" aria-label="文章标题" maxLength={160} value={draft.title} onChange={e => patch({ title: e.target.value })} />
      <div className="bar">
        <select aria-label="目标文件夹" value={draft.folder} onChange={e => patch({ folder: e.target.value })}>
          <option value="">选择文件夹</option>
          {library.folders.map(f => <option key={f}>{f}</option>)}
        </select>
        <button onClick={() => {
          const folder = prompt("新文件夹名称")?.trim();
          if (folder) run(async () => { await update({ action: "folder", folder }); patch({ folder }); });
        }}>新建文件夹</button>
        <input aria-label="文章网址" placeholder="网址后缀（可选，英文小写、数字和短横线）" value={draft.slug} onChange={e => patch({ slug: e.target.value })} />
      </div>
      <p className="hint">选择文件夹并保存当前版本后可发布。来源、文件夹与写作资料仅自己可见。</p>
      <div className="bar switch">
        <button aria-pressed={!preview} onClick={() => setPreview(false)}>Markdown</button>
        <button aria-pressed={preview} onClick={() => setPreview(true)}>预览</button>
      </div>
      <div className={preview ? "panes previewing" : "panes"}>
        <textarea aria-label="Markdown 正文" placeholder="开始写作…" value={draft.body} maxLength={120000} onChange={e => patch({ body: e.target.value })} />
        <section aria-label="实时预览"><Markdown body={draft.body} /></section>
      </div>
    </fieldset>
  </div>;

  async function extractOnly() { await extract(); }
}
