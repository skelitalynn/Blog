"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Guestbook, { prepareGuestbook } from "../guestbook-loader";

const Pet = dynamic(() => import("./pet"), { ssr: false });

const OpenGuestbook = createContext<() => void>(() => {});

export function GuestbookButton() {
  const open = useContext(OpenGuestbook);
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onPointerEnter={prepareGuestbook}
      onFocus={prepareGuestbook}
      onClick={open}
    >
      Guestbook
    </button>
  );
}

export function PetLoader({ children }: { children: ReactNode }) {
  const [book, setBook] = useState(false);
  const open = () => setBook(true);
  const path = usePathname();
  const [closed, setClosed] = useState(false);
  const [ready, setReady] = useState(false);
  const enabled = !closed && !path.startsWith("/studio");
  useEffect(() => {
    if (!enabled || ready) return;
    let timer: number;
    function schedule() {
      clearTimeout(timer);
      if (!document.hidden) timer = window.setTimeout(() => setReady(true), 1200);
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [enabled, ready]);
  return (
    <OpenGuestbook.Provider value={open}>
      {children}
      {enabled && ready && <Pet close={() => setClosed(true)} book={book} openBook={open} />}
      {book && !path.startsWith("/studio") && <Guestbook close={() => setBook(false)} />}
    </OpenGuestbook.Provider>
  );
}
