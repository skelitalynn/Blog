"use client";

import { useEffect, useRef, useState } from "react";
import type { PostSummary } from "@/content/types";
import { PostRow } from "./post-row";

type BlogListProps = {
  posts: readonly PostSummary[];
  index: Record<string, string>;
};

export function BlogList({ posts, index }: BlogListProps) {
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  function close() {
    setQuery("");
    setTag("");
    setOpen(false);
    toggle.current?.focus();
  }

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
        input.current?.focus();
      }
      if (open && e.key === "Escape") close();
    }
    window.addEventListener("keydown", shortcut);
    if (open) input.current?.focus();
    return () => window.removeEventListener("keydown", shortcut);
  }, [open]);

  const tags = Array.from(new Set(posts.flatMap(post => post.tags)));
  const term = query.trim().toLowerCase();
  const matches = posts.filter(p => (!tag || p.tags.includes(tag)) && (!term || index[p.slug].includes(term)));
  const years = Array.from(new Set(matches.map(p => p.date.slice(0, 4))));

  return <>
    <div className="flex items-center justify-between">
      <h1 className="page-title">Posts</h1>
      <button className="search-toggle" ref={toggle} aria-expanded={open} aria-controls="search"
        onClick={() => open ? close() : setOpen(true)}>
        <svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" aria-hidden="true">
          <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>
        </svg>
        {open ? "Close" : "Search"}
      </button>
    </div>
    <div id="search" hidden={!open} className="mt-5">
      <input ref={input} type="search" aria-label="Search articles" placeholder="Search…" value={query}
        onChange={e => setQuery(e.target.value)} className="w-full border-b bg-transparent py-2" />
      <div className="filters-row">
        {["", ...tags].map(t => <button key={t} aria-pressed={t === tag}
          onClick={() => setTag(t)}>{t || "All"}</button>)}
      </div>
    </div>
    {!matches.length && <p role="status" className="mt-8 text-muted">No matches</p>}
    {years.map(year => <section className="archive-year" key={year}>
      <h2>{year}</h2>
      <ul>{matches.filter(p => p.date.startsWith(year)).map(post =>
        <PostRow key={post.slug} post={post} shortDate />)}</ul>
    </section>)}
  </>;
}
