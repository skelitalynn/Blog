"use client";

import "@fontsource/kalam/latin-300.css";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Project, ProjectCatalog } from "@/content/types";

async function request(command: object) {
  const response = await fetch("/api/studio", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Studio": "1" },
    body: JSON.stringify(command),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Unable to save.");
  return data;
}

function Pencil() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 16 16.7 3.3a2.1 2.1 0 0 1 3 3L7 19l-5 1zM14 6l4 4" />
    </svg>
  );
}

type Editor = "add" | "select" | Project;

export function ProjectList({ initial, about = false }: { initial: ProjectCatalog; about?: boolean }) {
  const router = useRouter();
  const [author, setAuthor] = useState(false);
  const [saved, setSaved] = useState(initial);
  const [editor, setEditor] = useState<Editor>();
  const [filter, setFilter] = useState("");
  const catalog = saved.revision > initial.revision ? saved : initial;
  const { items, featured } = catalog;
  const Heading = about ? "h3" : "h2";
  const tags = [...new Set(items.flatMap((p) => p.tags))];
  const visible = about
    ? featured.flatMap((id) => items.filter((p) => p.id === id))
    : items.filter((p) => !filter || p.tags.includes(filter));

  useEffect(() => {
    let active = true;
    request({ action: "projectAccess" })
      .then((data) => {
        if (active) setAuthor(data.author);
      })
      .catch(() => setAuthor(false));
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <div className="project-heading">
        {about ? (
          <h2>
            <Link href="/projects">Projects</Link>
          </h2>
        ) : (
          <h1 className="page-title">Projects</h1>
        )}
        {author &&
          (about ? (
            <button aria-label="Choose featured projects" onClick={() => setEditor("select")}>
              <Pencil />
            </button>
          ) : (
            <button aria-label="Add project" onClick={() => setEditor("add")}>
              +
            </button>
          ))}
      </div>
      {!about && tags.length > 0 && (
        <div className="filters-row project-filters" role="group" aria-label="Filter by tag">
          {["", ...tags].map((tag) => (
            <button key={tag} aria-pressed={filter === tag} onClick={() => setFilter(tag)}>
              {tag || "All"}
            </button>
          ))}
        </div>
      )}
      <ul className="featured-projects">
        {visible.map((p) => (
          <li key={p.id}>
            <a href={p.repository} aria-label={p.name}>
              <Heading className="project-mark">
                <span className={p.name.length <= 9 ? "short-name" : ""}>{p.name}</span>
              </Heading>
              <div>
                <p>{p.summary}</p>
                {!about && <small>{p.tags.join(" · ")}</small>}
              </div>
              <span className="project-arrow" aria-hidden="true">
                ↗
              </span>
            </a>
            {author && !about && (
              <button className="project-edit" aria-label={"Edit " + p.name} onClick={() => setEditor(p)}>
                <Pencil />
              </button>
            )}
          </li>
        ))}
      </ul>
      {editor && (
        <ProjectDialog
          editor={editor}
          catalog={catalog}
          close={() => setEditor(undefined)}
          onSaved={(next) => {
            setSaved(next);
            setFilter("");
            setEditor(undefined);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

function ProjectDialog({
  editor,
  catalog,
  close,
  onSaved,
}: {
  editor: Editor;
  catalog: ProjectCatalog;
  close: () => void;
  onSaved: (next: ProjectCatalog) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [chosen, setChosen] = useState(catalog.featured);
  const revision = useRef(catalog.revision);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const project = typeof editor === "object" ? editor : undefined;
  const count = Math.min(3, catalog.items.length);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function save(command: object) {
    setBusy(true);
    setError("");
    try {
      const data = await request({ ...command, revision: revision.current });
      onSaved(data.catalog);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save.");
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editor === "select") return save({ action: "featureProjects", ids: chosen });
    const form = new FormData(event.currentTarget);
    const tags = String(form.get("tags"))
      .split(/[,，]/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (!tags.length) return setError("Add at least one tag.");
    return save({
      action: "saveProject",
      id: project?.id,
      name: form.get("name"),
      repository: form.get("repository"),
      summary: form.get("summary"),
      tags,
    });
  }

  return (
    <dialog
      className="project-dialog"
      ref={dialog}
      aria-labelledby="project-title"
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      onClose={close}
    >
      <form onSubmit={submit}>
        <h2 id="project-title">
          {editor === "select" ? "Featured projects" : project ? "Edit project" : "Add project"}
        </h2>
        {editor === "select" ? (
          <fieldset>
            <legend>
              {chosen.length} / {count}
            </legend>
            {catalog.items.map((p) => {
              const position = chosen.indexOf(p.id);
              return (
                <label key={p.id}>
                  <input
                    type="checkbox"
                    checked={position >= 0}
                    disabled={position < 0 && chosen.length === count}
                    onChange={(e) =>
                      setChosen(e.target.checked ? [...chosen, p.id] : chosen.filter((id) => id !== p.id))
                    }
                  />
                  {p.name}
                  <span aria-hidden="true">{position >= 0 && position + 1}</span>
                </label>
              );
            })}
          </fieldset>
        ) : (
          <>
            <label>
              Name
              <input name="name" required maxLength={60} defaultValue={project?.name} />
            </label>
            <label>
              URL
              <input
                name="repository"
                type="url"
                required
                maxLength={3000}
                defaultValue={project?.repository}
              />
            </label>
            <label>
              Description
              <textarea name="summary" rows={3} required maxLength={400} defaultValue={project?.summary} />
            </label>
            <label>
              Tags
              <input
                name="tags"
                required
                placeholder="TypeScript, Next.js"
                defaultValue={project?.tags.join(", ")}
              />
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="project-actions">
          {project && (
            <button
              className="remove-project"
              type="button"
              disabled={busy}
              onClick={() => {
                if (confirm("Remove “" + project.name + "” from this site?"))
                  void save({ action: "deleteProject", id: project.id });
              }}
            >
              Delete
            </button>
          )}
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button type="submit" disabled={busy || (editor === "select" && chosen.length !== count)}>
            Save
          </button>
        </div>
      </form>
    </dialog>
  );
}
