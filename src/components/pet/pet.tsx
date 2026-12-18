import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type CSSProperties } from "react";
import { afterIdle, nextPoke } from "./behavior";
import { sprite } from "./sprite";
import css from "./pet.module.css";

const Guestbook = dynamic(() => import("../guestbook"), { ssr: false });
type State = keyof typeof sprite.actions;
type Press = {
  id: number;
  x: number;
  y: number;
  left: number;
  top: number;
  width: number;
  height: number;
  moved: boolean;
  held: boolean;
};
const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(x, high));

// Keep the sprite and its popover together, including when a walk is interrupted.
function place(node: HTMLElement, x: number, y: number, width: number, height: number) {
  const left = clamp(x, 0, document.documentElement.clientWidth - width);
  const top = clamp(y, 0, innerHeight - height);
  node.style.transform = `translate3d(${left}px,${top}px,0)`;
  node.toggleAttribute("data-left", left < 150);
  node.toggleAttribute("data-top", top < 110);
}

function stop(node: HTMLElement) {
  const rect = node.getBoundingClientRect();
  node.getAnimations().forEach((animation) => animation.cancel());
  if (rect.width) place(node, rect.left, rect.top, rect.width, rect.height);
  return rect;
}

export default function Pet({ close }: { close: () => void }) {
  const [state, setState] = useState<State>("idle");
  const [hidden, setHidden] = useState(document.hidden);
  const [book, setBook] = useState(false);
  const dock = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const guestbookButton = useRef<HTMLButtonElement>(null);
  const press = useRef<Press>();
  const hold = useRef<number>();
  const pokes = useRef({ time: 0, count: 0 });
  const [reaction, restart] = useState(0);
  const [reduced, setReduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const quietSince = useRef(0);
  const bubble = state === "feedback" || state === "boxing";
  const menu = state === "interacting";

  function reset() {
    clearTimeout(hold.current);
    press.current = undefined;
    setState("idle");
    pokes.current.count = 0;
  }

  useLayoutEffect(() => {
    const node = dock.current!;
    const { width, height } = node.getBoundingClientRect();
    place(node, innerWidth - width - 10, innerHeight - height - 8, width, height);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    function preference() {
      setReduced(motion.matches);
      layout();
    }
    if (!motion.matches && !document.hidden) {
      try {
        if (!localStorage.getItem("apple-greeted")) {
          localStorage.setItem("apple-greeted", "1");
          setState("waving");
        }
      } catch {
        // Storage is optional.
      }
    }
    function layout() {
      stop(node);
      reset();
    }
    function visibility() {
      layout();
      setHidden(document.hidden);
    }
    motion.addEventListener("change", preference);
    window.addEventListener("resize", layout);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(hold.current);
      motion.removeEventListener("change", preference);
      window.removeEventListener("resize", layout);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  useLayoutEffect(() => {
    if (!hidden && !book) stop(dock.current!);
  }, [hidden, book]);

  useEffect(() => {
    if (hidden || book || reduced) return;
    quietSince.current = performance.now();
    function activity(event: Event) {
      quietSince.current = event.timeStamp;
    }
    const events = ["pointerdown", "pointermove", "keydown", "scroll"];
    for (const event of events) window.addEventListener(event, activity, { passive: true });
    return () => {
      for (const event of events) window.removeEventListener(event, activity);
    };
  }, [hidden, book, reduced]);

  useEffect(() => {
    if (hidden || book || menu || state === "leaving" || state === "dragging" || state === "annoyed") return;
    if (state === "idle" && reduced) return;
    let walkTime = 0;
    if (state === "walking") {
      const node = dock.current!;
      const { left, top, width, height } = node.getBoundingClientRect();
      const x = Math.random() * (document.documentElement.clientWidth - width);
      const y = Math.random() * (innerHeight - height);
      const start = node.style.transform;
      node.toggleAttribute("data-west", x < left);
      place(node, x, y, width, height);
      walkTime = clamp(Math.hypot(x - left, y - top) * 9, 1200, 9500);
      node.animate([{ transform: start }, { transform: node.style.transform }], {
        duration: walkTime,
        easing: "ease-in-out",
      });
    }
    const delay = {
      idle: matchMedia("(pointer: coarse)").matches ? 15000 : 6000,
      walking: walkTime,
      sleeping: 12000,
      waving: 1320,
      coding: 7200,
      music: 5600,
      landing: 480,
      tripping: 760,
      boxing: 2300,
      feedback: 3200,
    }[state];
    const timer = window.setTimeout(() => {
      if (press.current) return;
      if (state === "idle") {
        const next = afterIdle(new Date().getHours(), performance.now() - quietSince.current, Math.random());
        if (next === "coding") quietSince.current = Infinity;
        setState(next);
      } else if (state === "walking" && Math.random() < 0.12) {
        setState("tripping");
      } else setState("idle");
    }, delay);
    return () => clearTimeout(timer);
  }, [state, hidden, book, menu, reduced, reaction]);

  useEffect(() => {
    if (!menu && !bubble) return;
    if (menu) guestbookButton.current?.focus({ preventScroll: true });
    function dismiss(e: globalThis.PointerEvent) {
      if (!dock.current?.contains(e.target as Node)) reset();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        reset();
        button.current?.focus({ preventScroll: true });
      }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [bubble, menu]);

  function start(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    // Prevent the browser from dragging a link exposed as the pet moves away.
    e.preventDefault();
    const node = e.currentTarget;
    const { left, top, width, height } = stop(dock.current!);
    node.setPointerCapture(e.pointerId);
    const active: Press = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      left,
      top,
      width,
      height,
      moved: false,
      held: false,
    };
    press.current = active;
    if (e.pointerType !== "mouse")
      hold.current = window.setTimeout(() => {
        active.held = true;
        setState("interacting");
      }, 500);
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(dx, dy) < 6) return;
    if (!p.moved) {
      clearTimeout(hold.current);
      p.moved = true;
      p.held = false;
      setState("dragging");
      hold.current = window.setTimeout(() => setState("annoyed"), 2000);
    }
    place(dock.current!, p.left + dx, p.top + dy, p.width, p.height);
  }

  function leave() {
    if (reduced) return close();
    const node = dock.current!;
    const { left, top, width } = stop(node);
    const west = left + width / 2 < document.documentElement.clientWidth / 2;
    node.toggleAttribute("data-west", west);
    const x = west ? -width : innerWidth;
    setState("leaving");
    // A cancelled animation (resize, tab switch) also completes dismissal.
    const exit = node.animate(
      [{ transform: node.style.transform }, { transform: `translate3d(${x}px,${top}px,0)` }],
      { duration: clamp(Math.abs(x - left) * 3, 500, 1500), fill: "forwards" },
    );
    exit.onfinish = exit.oncancel = close;
  }

  const [row, duration] = sprite.actions[state];
  const style = {
    backgroundImage: "url(" + sprite.url + ")",
    backgroundSize: sprite.frames * 100 + "% " + sprite.rows * 100 + "%",
    backgroundPositionY: (100 * row) / (sprite.rows - 1) + "%",
    "--cycle": duration + "ms",
    "--frames": sprite.frames,
    "--end": (100 * sprite.frames) / (sprite.frames - 1) + "%",
  } as CSSProperties;

  return (
    <div className={css.anchor}>
      <div ref={dock} className={css.dock} data-state={state} hidden={hidden || book}>
        <button
          ref={button}
          className={css.pet}
          aria-label="Desktop pet"
          aria-expanded={menu}
          onPointerDown={start}
          onPointerMove={move}
          onPointerCancel={reset}
          onLostPointerCapture={() => {
            if (press.current) reset();
          }}
          onPointerUp={(e) => {
            const p = press.current;
            if (p?.id !== e.pointerId) return;
            const previous = pokes.current;
            const count = nextPoke(previous.count, e.timeStamp - previous.time);
            reset();
            if (p.held) setState("interacting");
            else if (p.moved && !reduced) setState("landing");
            else if (!p.moved && !menu) {
              pokes.current = { time: e.timeStamp, count };
              restart((n) => n + 1);
              setState(count === 3 ? "boxing" : "feedback");
            }
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            if (press.current?.moved) return;
            stop(dock.current!);
            if (press.current) press.current.held = true;
            setState("interacting");
          }}
          onClick={(e) => {
            if (e.detail === 0) {
              stop(dock.current!);
              setState("interacting");
            }
          }}
        >
          <span key={state + reaction} style={style} />
        </button>
        {bubble && (
          <button className={css.bubble} onClick={() => setState("interacting")}>
            {state === "boxing" ? "Stop poking me." : "♥ Menu"}
          </button>
        )}
        {menu && (
          <div className={css.bubble}>
            <button
              ref={guestbookButton}
              onClick={() => {
                reset();
                setBook(true);
              }}
            >
              Guestbook
            </button>
            <button onClick={leave}>Close pet</button>
          </div>
        )}
      </div>
      {book && <Guestbook close={() => setBook(false)} />}
    </div>
  );
}
