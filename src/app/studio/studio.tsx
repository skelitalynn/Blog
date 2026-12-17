"use client";

import { useCallback, useEffect, useState } from "react";
import type { Draft, Library, Mutation } from "@/studio/model";
import { send } from "./client";
import Editor from "./editor";

const tabs = ["草稿", "已发布", "写作设置"] as const;
type Tab = typeof tabs[number];

export default function Studio() {
  const [library, setLibrary] = useState<Library>();
  const [editor, setEditor] = useState<Draft>();
  const [tab, setTab] = useState<Tab>("草稿");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [model, setModel] = useState("");

  const load = useCallback(async () => {
    const info = await send({ action: "read" });
    setLibrary(info.library);
    setModel(info.enabled ? info.model : "");
  }, []);

  useEffect(() => {
    load().catch(e => { if (e.message !== "请先登录。") setNotice(e.message); })
      .finally(() => setLoading(false));
  }, [load]);

  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try { await work(); }
    catch (e) { setNotice(e instanceof Error ? e.message : "请重试。"); }
    finally { setBusy(false); }
  }

  async function update(command: Mutation) {
    const { library: next } = await send({ ...command, revision: library?.revision });
    setLibrary(next);
    return next;
  }

  if (loading) return <p className="py-12 text-muted">正在打开 Studio…</p>;
  if (!library) return (
    <form className="studio login" lang="zh-CN" onSubmit={event => {
      event.preventDefault();
      const key = new FormData(event.currentTarget).get("key");
      run(async () => { await send({ action: "login", key }); await load(); });
    }}>
      <h1>Studio</h1>
      <p>Skelita Lynn 的私人写作空间</p>
      <label>作者口令<input name="key" type="password" autoComplete="current-password" required /></label>
      <button disabled={busy} className="primary">进入工作台</button>
      <p role="status">{notice}</p>
    </form>
  );

  if (editor) return <Editor initial={editor} library={library} model={model}
    update={update} close={published => {
      setEditor(undefined); setFilter(""); setQuery(""); setNotice("");
      setTab(published ? "已发布" : "草稿");
    }} />;

  const entries = tab === "草稿" ? library.drafts : library.published;
  const items = entries.filter(item => (!filter || item.folder === filter) &&
    [item.title, "body" in item ? item.body : item.content].join(" ").toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="studio" lang="zh-CN">
      <div className="bar">
        <h1>Studio</h1>
        <button className="quiet" onClick={() => run(async () => {
          await send({ action: "logout" });
          location.reload();
        })}>退出</button>
      </div>
      <nav className="bar">
        {tabs.map(name => <button key={name} aria-pressed={name === tab} disabled={busy}
          onClick={() => { setTab(name); setNotice(""); }}>{name}</button>)}
        <button className="primary push" onClick={() => setEditor({
          id: crypto.randomUUID(), title: "", slug: "", body: "", tags: [], folder: filter, source: "",
        })}>新建文章</button>
      </nav>
      {tab === "写作设置" ? (
        <form className="settings" onSubmit={event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const field = (name: string) => String(fields.get(name) || "");
          run(async () => {
            await update({ action: "settings", settings: { style: field("style"), skill: field("skill"), examples: field("examples") } });
            setNotice("写作设置已保存。");
          });
        }}>
          <p>仅作者可见。生成时使用保存的版本。{model ? "当前模型 · " + model : "当前可复制写作提示给 Codex"}</p>
          <label>个人风格<textarea name="style" rows={4} maxLength={5000} defaultValue={library.settings.style} /></label>
          <label>Writing Skill<textarea name="skill" rows={10} maxLength={18000} defaultValue={library.settings.skill} /></label>
          <label>参考文章<textarea name="examples" rows={10} maxLength={24000} defaultValue={library.settings.examples} /></label>
          <button className="primary" disabled={busy}>保存设置</button>
        </form>
      ) : <>
        <div className="bar filters">
          <input aria-label="搜索文章" placeholder="搜索标题或正文" type="search" value={query} onChange={e => setQuery(e.target.value)} />
          <select aria-label="文件夹筛选" value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="">全部文件夹</option>
            {library.folders.map(f => <option key={f}>{f}</option>)}
          </select>
          <button className="quiet" onClick={() => {
            const folder = prompt("新文件夹名称")?.trim();
            if (folder) run(async () => { await update({ action: "folder", folder }); setFilter(folder); });
          }}>新建文件夹</button>
        </div>
        {!items.length && <p className="my-10">{query || filter ? "没有匹配的文章。" : "这里还没有" + tab + "文章。"}</p>}
        {items.map(item => <div className="bar entry" key={item.id}>
          {"body" in item ? <>
            <button className="article-link" onClick={() => setEditor(item)}>{item.title || "未命名草稿"}</button>
            <span>{item.folder || "未归类"}</span>
            <button className="quiet" disabled={busy} onClick={() => {
              if (confirm("确定永久删除这篇草稿？")) run(async () => { await update({ action: "delete", id: item.id }); });
            }}>删除</button>
          </> : <>
            <a className="article-link" href={"/blog/" + item.slug}>{item.title} ↗</a>
            <span>{item.folder} · {item.date}</span>
          </>}
        </div>)}
      </>}
      <p role="status">{notice}</p>
    </div>
  );
}
