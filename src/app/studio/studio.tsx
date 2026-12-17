"use client";

import { useCallback, useEffect, useState } from "react";
import type { Draft, Library, Mutation } from "@/studio/model";
import { editable } from "@/studio/model";
import { send } from "./client";
import { PasswordForm } from "./password";
import Editor from "./editor";

const tabs = ["草稿", "已发布", "写作设置"] as const;
type Tab = (typeof tabs)[number];

export default function Studio() {
  const [setup, setSetup] = useState("");
  const [changePassword, setChangePassword] = useState(false);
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
    const token = new URLSearchParams(location.hash.slice(1)).get("setup");
    if (token) {
      setSetup(token);
      history.replaceState(history.state, "", location.pathname);
      setLoading(false);
      return;
    }
    load()
      .catch((e) => {
        if (e.message !== "请先登录。") setNotice(e.message);
      })
      .finally(() => setLoading(false));
  }, [load]);

  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      await work();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "请重试。");
    } finally {
      setBusy(false);
    }
  }

  async function update(command: Mutation, revision = library?.revision) {
    const { library: next } = await send({ ...command, revision });
    setLibrary(next);
    return next;
  }

  if (loading) return <p className="py-12 text-muted">正在打开 Studio…</p>;
  if (!library)
    return (
      <>
        <PasswordForm
          setup={setup}
          done={async () => {
            setSetup("");
            await load();
          }}
        />
        {notice && <p role="alert">{notice}</p>}
      </>
    );

  if (editor)
    return (
      <Editor
        initial={editor}
        library={library}
        model={model}
        update={update}
        close={(published) => {
          setEditor(undefined);
          setFilter("");
          setQuery("");
          setNotice("");
          setTab(published ? "已发布" : "草稿");
        }}
      />
    );

  const entries = tab === "草稿" ? library.drafts : library.published;
  const items = entries.filter(
    (item) =>
      (!filter || item.folder === filter) &&
      [item.title, "body" in item ? item.body : item.content]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );

  return (
    <div className="studio" lang="zh-CN">
      <div className="bar">
        <h1>Studio</h1>
        <a
          className="quiet"
          download
          href="/api/studio/backup"
          onClick={(e) => {
            if (!confirm("备份含私人稿和写作资料。确认下载到受信任的设备？")) e.preventDefault();
          }}
        >
          导出备份
        </a>
        <button className="quiet" aria-expanded={changePassword} onClick={() => setChangePassword((v) => !v)}>
          {changePassword ? "收起" : "修改密码"}
        </button>
        <button
          className="quiet"
          onClick={() =>
            run(async () => {
              await send({ action: "logout" });
              location.reload();
            })
          }
        >
          退出
        </button>
      </div>
      {changePassword && <PasswordForm change done={async () => {}} />}
      <nav className="bar">
        {tabs.map((name) => (
          <button
            key={name}
            aria-pressed={name === tab}
            disabled={busy}
            onClick={() => {
              setTab(name);
              setNotice("");
            }}
          >
            {name}
          </button>
        ))}
        <button
          disabled={busy}
          className="primary push"
          onClick={() =>
            setEditor({
              id: crypto.randomUUID(),
              title: "",
              slug: "",
              body: "",
              tags: [],
              folder: filter,
              source: "",
            })
          }
        >
          新建文章
        </button>
      </nav>
      {tab === "写作设置" ? (
        <form
          className="settings"
          onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            const field = (name: string) => String(fields.get(name) || "");
            run(async () => {
              await update({
                action: "settings",
                settings: { style: field("style"), skill: field("skill"), examples: field("examples") },
              });
              setNotice("写作设置已保存。");
            });
          }}
        >
          <p>
            这些设置仅供当前项目的 Codex 写作使用。
            {model && "站内模型 " + model + " 只接收确认可公开的链接与正文。"}
          </p>
          <label>
            个人风格
            <textarea name="style" rows={4} maxLength={5000} defaultValue={library.settings.style} />
          </label>
          <label>
            Writing Skill
            <textarea name="skill" rows={10} maxLength={18000} defaultValue={library.settings.skill} />
          </label>
          <label>
            参考文章
            <textarea name="examples" rows={10} maxLength={24000} defaultValue={library.settings.examples} />
          </label>
          <button className="primary" disabled={busy}>
            保存设置
          </button>
        </form>
      ) : (
        <>
          <div className="bar filters">
            <input
              aria-label="搜索文章"
              placeholder="搜索标题或正文"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select aria-label="文件夹筛选" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">全部文件夹</option>
              {library.folders.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
            <button
              className="quiet"
              onClick={() => {
                const folder = prompt("新文件夹名称")?.trim();
                if (folder)
                  run(async () => {
                    await update({ action: "folder", folder });
                    setFilter(folder);
                  });
              }}
            >
              新建文件夹
            </button>
            {filter && (
              <>
                <button
                  disabled={busy}
                  className="quiet"
                  onClick={() => {
                    const name = prompt("文件夹新名称", filter)?.trim();
                    if (name !== undefined)
                      run(async () => {
                        if (!name) throw new Error("名称不能为空。");
                        await update({ action: "rename", folder: filter, name });
                        setFilter(name);
                      });
                  }}
                >
                  重命名
                </button>
                <button
                  disabled={busy}
                  className="quiet"
                  onClick={() => {
                    if (confirm("删除空文件夹「" + filter + "」？"))
                      run(async () => {
                        await update({ action: "removeFolder", folder: filter });
                        setFilter("");
                      });
                  }}
                >
                  删除文件夹
                </button>
              </>
            )}
          </div>
          {!items.length && (
            <p className="my-10">{query || filter ? "没有匹配的文章。" : "这里还没有" + tab + "文章。"}</p>
          )}
          {items.map((item) => {
            const live = library.published.find((p) => p.id === item.id);
            const pending = library.drafts.find((d) => d.id === item.id);
            const edit = () => setEditor(pending ?? editable(live!));
            return (
              <div className="bar entry" key={item.id}>
                {"body" in item ? (
                  <button className="article-link" disabled={busy} onClick={edit}>
                    {item.title || "未命名草稿"}
                  </button>
                ) : (
                  <>
                    <a className="article-link" href={"/blog/" + item.slug}>
                      {item.title} ↗
                    </a>
                    <button className="quiet" disabled={busy} onClick={edit}>
                      {pending ? "继续修订" : "编辑"}
                    </button>
                  </>
                )}
                {live && pending && <span>有私人修订</span>}
                {"date" in item && <span>{item.date}</span>}
                <select
                  aria-label={"移动文章 " + item.title}
                  value={item.folder}
                  disabled={busy}
                  onChange={(e) => {
                    const folder = e.target.value;
                    run(async () => {
                      await update({ action: "move", id: item.id, folder });
                      setNotice("已移动至 " + folder);
                    });
                  }}
                >
                  <option value="" disabled>
                    未归类
                  </option>
                  {library.folders.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
                {"date" in item && (
                  <button
                    className="quiet"
                    disabled={busy}
                    onClick={() => {
                      if (confirm("撤回《" + item.title + "》？将下线公开版并保留最新私人稿。"))
                        run(async () => {
                          await update({ action: "withdraw", id: item.id, confirmed: true });
                          setNotice("已撤回到草稿箱。");
                        });
                    }}
                  >
                    撤回
                  </button>
                )}
                <button
                  className="quiet"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        "永久删除《" +
                          (item.title || "未命名草稿") +
                          "》" +
                          (live ? "的公开文章和全部私人修订" : "的私人草稿") +
                          "？此操作无法撤销。",
                      )
                    )
                      run(async () => {
                        await update({ action: "delete", id: item.id, confirmed: true });
                      });
                  }}
                >
                  删除
                </button>
              </div>
            );
          })}
        </>
      )}
      <p role="status">{notice}</p>
    </div>
  );
}
