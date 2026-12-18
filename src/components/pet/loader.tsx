"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const Pet = dynamic(() => import("./pet"), { ssr: false });

export function PetLoader() {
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
  return enabled && ready ? (
    <Pet key={path} article={path.startsWith("/blog/")} close={() => setClosed(true)} />
  ) : null;
}
