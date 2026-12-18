import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type CSSProperties } from "react";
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
  const cycle = useRef(0);
  const menu = state === "interacting";

  function reset() {
    clearTimeout(hold.current);
    press.current = undefined;
    setState("idle");
  }

  useLayoutEffect(() => {
    const node = dock.current!;
    const { width, height } = node.getBoundingClientRect();
    place(node, innerWidth - width - 10, innerHeight - height - 8, width, height);
    function layout() {
      stop(node);
      reset();
    }
    function visibility() {
      layout();
      setHidden(document.hidden);
    }
    window.addEventListener("resize", layout);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(hold.current);
      window.removeEventListener("resize", layout);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  useLayoutEffect(() => {
    if (!hidden && !book) stop(dock.current!);
  }, [hidden, book]);

  useEffect(() => {
    if (hidden || book || menu || state === "dragging") return;
    if (state === "idle" && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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
      feedback: 3200,
    }[state];
    const timer = window.setTimeout(() => {
      if (press.current) return;
      if (state === "idle") setState(++cycle.current % 3 === 0 ? "sleeping" : "walking");
      else setState("idle");
    }, delay);
    return () => clearTimeout(timer);
  }, [state, hidden, book, menu]);

  useEffect(() => {
    if (!menu && state !== "feedback") return;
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
  }, [state, menu]);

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
    }
    place(dock.current!, p.left + dx, p.top + dy, p.width, p.height);
  }

  const [row, duration] = sprite.actions[state];
  const style = {
    backgroundImage: "url(" + sprite.url + ")",
    backgroundSize: sprite.frames * 100 + "% " + sprite.rows * 100 + "%",
    backgroundPositionY: (100 * row) / (sprite.rows - 1) + "%",
    animationDuration: duration + "ms",
    animationTimingFunction: "steps(" + sprite.frames + ")",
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
            reset();
            if (p.held) setState("interacting");
            else if (!p.moved && !menu) setState("feedback");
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
          <span style={style} />
        </button>
        {state === "feedback" && (
          <button className={css.bubble} onClick={() => setState("interacting")}>
            ♥ Menu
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
            <button onClick={close}>Close pet</button>
          </div>
        )}
      </div>
      {book && <Guestbook close={() => setBook(false)} />}
    </div>
  );
}
