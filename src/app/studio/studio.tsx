"use client";

import Guestbook, { prepareGuestbook } from "@/components/guestbook-loader";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Draft, Library, Mutation } from "@/studio/model";
import { editable } from "@/studio/model";
import { send, type SyncState } from "./client";
import { PasswordForm } from "./password";
import Editor from "./editor";

const tabs = ["草稿", "已发布", "设置"] as const;
type Tab = (typeof tabs)[number];

export default function Studio() {
  const router = useRouter();
  const [sync, setSync] = useState<SyncState>("disabled");
  const [syncEvent, setSyncEvent] = useState("");
  const [folderMenu, setFolderMenu] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [creating, setCreating] = useState(false);
  const [fromUrl, setFromUrl] = useState(false);
  const [menu, setMenu] = useState("");
  const [setup, setSetup] = useState("");
  const [guestbook, setGuestbook] = useState(false);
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
    setSync(info.sync);
    setModel(info.enabled ? info.model : "");
    // Discard guest pages cached before login or migration of an existing session.
    router.refresh();
  }, [router]);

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
    const { library: next, sync: state } = await send({ ...command, revision });
    setLibrary(next);
    if (state) {
      setSync(state);
      setSyncEvent(
        command.action === "publish" ? "已发布" : command.action === "withdraw" ? "已撤回" : "已删除",
      );
    }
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
        fromUrl={fromUrl}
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

  function select(next: Tab, folder = "") {
    setTab(next);
    setFilter(folder);
    setQuery("");
    setDrawer(false);
    setFolderMenu(false);
    setMenu("");
    setNotice("");
    setCreating(false);
  }
  function create(url: boolean) {
    setCreating(false);
    setFromUrl(url);
    setEditor({
      id: crypto.randomUUID(),
      title: "",
      slug: "",
      body: "",
      tags: [],
      folder: filter,
      source: "",
    });
  }
  function move(id: string, folder: string) {
    if (!entries.some((item) => item.id === id) || !folder) return;
    run(async () => {
      await update({ action: "move", id, folder });
      setMenu("");
      setNotice("已移至 " + folder);
    });
  }
  return (
    <div
      className="studio workspace"
      lang="zh-CN"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setMenu("");
          setCreating(false);
          setDrawer(false);
          setFolderMenu(false);
        }
      }}
    >
      <button className="directory" aria-expanded={drawer} onClick={() => setDrawer(!drawer)}>
        <span aria-hidden="true">☰</span> {drawer ? "收起目录" : "目录"}
      </button>
      <aside className={drawer ? "rail expanded" : "rail"}>
        <h1>Studio</h1>
        <nav aria-label="稿件">
          {tabs.slice(0, 2).map((name, i) => (
            <button
              key={name}
              disabled={busy}
              aria-pressed={tab === name && !filter}
              onClick={() => select(name)}
            >
              <svg
                aria-hidden="true"
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.65"
                strokeLinejoin="round"
              >
                <path
                  d={
                    i
                      ? "M3 5h18v15H3zM3 10h18M8 2v6m8-6v6M7 15h5"
                      : "M5 3h10l4 4v14H5zM14 3v6h5M8 13h8M8 17h6"
                  }
                />
              </svg>
              {name}
              <span>{i ? library.published.length : library.drafts.length}</span>
            </button>
          ))}
        </nav>
        <div className="folder-head">
          文件夹
          <button
            aria-label="新建文件夹"
            disabled={busy}
            onClick={() => {
              const folder = prompt("新文件夹名称")?.trim();
              if (folder)
                run(async () => {
                  await update({ action: "folder", folder });
                  select("草稿", folder);
                });
            }}
          >
            ＋
          </button>
        </div>
        <nav aria-label="文件夹">
          {library.folders.map((f) => (
            <button
              key={f}
              disabled={busy}
              aria-pressed={filter === f}
              onClick={() => select(tab === "设置" ? "草稿" : tab, f)}
              onDragOver={(e) => {
                e.preventDefault();
                e.currentTarget.classList.add("over");
              }}
              onDragLeave={(e) => e.currentTarget.classList.remove("over")}
              onDrop={(e) => {
                e.preventDefault();
                e.currentTarget.classList.remove("over");
                move(e.dataTransfer.getData("application/x-studio-id"), f);
              }}
            >
              <svg
                aria-hidden="true"
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.65"
                strokeLinejoin="round"
              >
                <path d="M2 5h8l2 3h10v12H2z" />
              </svg>
              <span className="folder-name" title={f}>{f}</span>
            </button>
          ))}
        </nav>
        <button className="gear" aria-pressed={tab === "设置"} onClick={() => select("设置")}>
          <svg
            aria-hidden="true"
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.65"
          >
            <path d="M3 7h4m6 0h8M3 17h8m6 0h4" />
            <circle cx="10" cy="7" r="3" />
            <circle cx="14" cy="17" r="3" />
          </svg>
          设置
        </button>
      </aside>
      <section className="desk">
        <div className="bar heading">
          <div className="heading-title">
            <h2>{filter || tab}</h2>
            {filter && (
              <button
                className="quiet folder-menu"
                aria-label="管理文件夹"
                aria-expanded={folderMenu}
                onClick={() => setFolderMenu(!folderMenu)}
              >
                ···
              </button>
            )}
          </div>
          {tab !== "设置" && (
            <div className="search-box">
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <circle cx="10" cy="10" r="7" />
                <path d="m15 15 6 6" />
              </svg>
              <input
                className="find"
                aria-label="搜索文章"
                placeholder="搜索文章"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          )}
          {tab !== "设置" && (
            <button
              className="primary new-post"
              disabled={busy}
              aria-expanded={creating}
              onClick={() => setCreating(!creating)}
            >
              ＋ 新建文章
            </button>
          )}
        </div>
        {filter && folderMenu && (
          <div className="bar folder-actions">
            <button
              disabled={busy}
              onClick={() => {
                const name = prompt("文件夹新名称", filter)?.trim();
                if (name)
                  run(async () => {
                    await update({ action: "rename", folder: filter, name });
                    select(tab, name);
                  });
              }}
            >
              重命名
            </button>
            <button
              disabled={busy}
              onClick={() => {
                if (confirm("删除空文件夹「" + filter + "」？"))
                  run(async () => {
                    await update({ action: "removeFolder", folder: filter });
                    select(tab);
                  });
              }}
            >
              删除文件夹
            </button>
          </div>
        )}
        {creating && (
          <div className="bar choices">
            <button onClick={() => create(false)}>空白文章</button>
            <button onClick={() => create(true)}>从链接写作</button>
          </div>
        )}
        <p role="status">{notice}</p>
        {(tab === "设置" || syncEvent || ["permission", "failed", "conflict"].includes(sync)) && (
          <div className="bar sync-line" role="status">
            <span>
              {syncEvent && syncEvent + " · "}
              <a href="https://github.com/skelitalynn/note/tree/master/blog" target="_blank" rel="noreferrer">
                GitHub ↗
              </a>
               {" · "}
              {
                {
                  permission: "请检查 note 仓库的读写授权",
                  disabled: "待配置",
                  pending: "待同步",
                  synced: "已同步",
                  failed: "同步失败",
                  conflict: "仓库文件有手动修改",
                }[sync]
              }
            </span>
            {sync !== "disabled" && (
              <button
                className="quiet"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const next = (await send({ action: "syncNote" })).sync;
                    setSync(next);
                    if (next === "synced" && tab !== "设置") setNotice("GitHub 已同步");
                    setSyncEvent("");
                  })
                }
              >
                {busy ? "同步中…" : sync === "synced" ? "重新同步" : "同步"}
              </button>
            )}
            {syncEvent && (
              <button aria-label="关闭同步提示" className="quiet push" onClick={() => setSyncEvent("")}>
                ×
              </button>
            )}
          </div>
        )}
        {tab === "设置" ? (
          <>
            <div className="bar account">
              <a
                download
                href="/api/studio/backup"
                onClick={(e) => {
                  if (!confirm("备份包含私人稿和写作资料，确认下载？")) e.preventDefault();
                }}
              >
                导出备份
              </a>
              <button
                className="quiet"
                aria-haspopup="dialog"
                onPointerEnter={prepareGuestbook}
                onFocus={prepareGuestbook}
                onClick={() => setGuestbook(true)}
              >
                留言管理
              </button>
              {guestbook && <Guestbook admin close={() => setGuestbook(false)} />}
              <button className="quiet" onClick={() => setChangePassword(!changePassword)}>
                {changePassword ? "收起" : "修改密码"}
              </button>
              <button
                className="quiet push"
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
            <h3>写作偏好</h3>
            <form
              className="settings preferences"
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
              <label>
                个人风格
                <textarea name="style" rows={3} maxLength={5000} defaultValue={library.settings.style} />
              </label>
              <label>
                Writing Skill
                <textarea name="skill" rows={6} maxLength={18000} defaultValue={library.settings.skill} />
              </label>
              <label>
                参考文章
                <textarea
                  name="examples"
                  rows={6}
                  maxLength={24000}
                  defaultValue={library.settings.examples}
                />
              </label>
              <button className="primary" disabled={busy}>
                保存设置
              </button>
            </form>
          </>
        ) : (
          <>
            {filter && (
              <div className="bar folder-tabs">
                {tabs.slice(0, 2).map((t) => (
                  <button aria-pressed={tab === t} key={t} onClick={() => select(t, filter)}>
                    {t}
                  </button>
                ))}
              </div>
            )}
            {!items.length && <p className="my-10 text-muted">{query ? "无匹配结果" : "暂无文章"}</p>}
            {items.map((item) => {
              const live = library.published.find((p) => p.id === item.id);
              const pending = library.drafts.find((p) => p.id === item.id);
              return (
                <article
                  className="record"
                  key={item.id}
                  draggable={!busy}
                  onDragStart={(e) => e.dataTransfer.setData("application/x-studio-id", item.id)}
                >
                  <div className="record-line">
                    <button
                      disabled={busy}
                      className="article-link"
                      onClick={() => {
                        setFromUrl(false);
                        setMenu("");
                        setEditor(pending ?? editable(live!));
                      }}
                    >
                      {item.title || "未命名草稿"}
                    </button>
                    <span title={live && pending ? undefined : item.folder}>
                      {live && pending ? "修订中" : item.folder}
                    </span>
                    <button
                      className="more"
                      aria-label={"管理 " + item.title}
                      aria-expanded={menu === item.id}
                      onClick={() => setMenu(menu === item.id ? "" : item.id)}
                    >
                      ···
                    </button>
                  </div>
                  {menu === item.id && (
                    <div className="bar actions">
                      {library.folders.length > 0 && (
                        <select
                          disabled={busy}
                          aria-label="移动文章"
                          value=""
                          onChange={(e) => move(item.id, e.target.value)}
                        >
                          <option disabled value="">
                            移至…
                          </option>
                          {library.folders.map((f) => (
                            <option key={f}>{f}</option>
                          ))}
                        </select>
                      )}
                      {live && (
                        <>
                          <a href={"/blog/" + live.slug}>查看 ↗</a>
                          <button
                            className="quiet"
                            disabled={busy}
                            onClick={() => {
                              if (confirm("撤回《" + live.title + "》并保留最新私人稿？"))
                                run(async () => {
                                  await update({ action: "withdraw", id: item.id, confirmed: true });
                                  select("草稿");
                                });
                            }}
                          >
                            撤回
                          </button>
                        </>
                      )}
                      <button
                        className="quiet danger"
                        disabled={busy}
                        onClick={() => {
                          if (
                            confirm(
                              "永久删除《" +
                                (item.title || "未命名草稿") +
                                "》" +
                                (live ? "的公开文章和全部私人修订" : "的私人草稿") +
                                "？",
                            )
                          )
                            run(async () => {
                              await update({ action: "delete", id: item.id, confirmed: true });
                              setMenu("");
                            });
                        }}
                      >
                        删除
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </>
        )}
      </section>
    </div>
  );
}
