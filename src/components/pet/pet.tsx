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
  base: DOMRect;
  moved: boolean;
  held: boolean;
};
const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(x, high));

export default function Pet({ article, close }: { article: boolean; close: () => void }) {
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
    button.current?.style.removeProperty("transform");
    setState("idle");
  }

  useLayoutEffect(() => {
    const node = dock.current!;
    const main = document.querySelector("main")!;
    function layout() {
      reset();
      const gutter = main.getBoundingClientRect().left + parseFloat(getComputedStyle(main).paddingLeft);
      const wide = gutter >= node.offsetWidth + 20;
      // In narrow articles anchor to the existing 5rem of bottom padding.
      node.style.position = article && !wide ? "absolute" : "fixed";
      node.style.setProperty(
        "--walk",
        -Math.max(
          0,
          Math.min(150, (wide ? gutter : document.documentElement.clientWidth) - node.offsetWidth - 20),
        ) + "px",
      );
    }
    function visibility() {
      reset();
      setHidden(document.hidden);
    }
    layout();
    window.addEventListener("resize", layout);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(hold.current);
      window.removeEventListener("resize", layout);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [article]);

  useEffect(() => {
    if (hidden || book || menu || state === "dragging") return;
    if (state === "idle" && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const delay = {
      idle: matchMedia("(pointer: coarse)").matches ? 26000 : 9500,
      walking: 6500,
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
    const node = e.currentTarget;
    const { left, top } = node.getBoundingClientRect();
    node.setPointerCapture(e.pointerId);
    const active: Press = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      left,
      top,
      base: dock.current!.getBoundingClientRect(),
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
    if (!p || p.id !== e.pointerId || p.held) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(dx, dy) < 6) return;
    if (!p.moved) {
      clearTimeout(hold.current);
      p.moved = true;
      setState("dragging");
    }
    const base = p.base;
    const x = clamp(p.left + dx, 0, innerWidth - base.width) - base.left;
    const y = clamp(p.top + dy, 0, innerHeight - base.height) - base.top;
    e.currentTarget.style.transform = "translate3d(" + x + "px," + y + "px,0)";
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
            if (press.current) press.current.held = true;
            setState("interacting");
          }}
          onClick={(e) => {
            if (e.detail === 0) setState("interacting");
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
