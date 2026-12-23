"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { PIN_LANDS, PIN_SETTLES, Rig, pinCount, pinFalls, type RigState } from "@/components/rig";

type MachineProps = {
  id: string;
  state: RigState;
  /** The count, where there is one. Shown on the counter. */
  figure: string | null;
  /** The sentence the count completes. */
  children: ReactNode;
  /** Says what this machine is, when it is only an example. */
  tag?: string;
  /** What was read and when, along the bottom edge. */
  plate?: ReactNode;
  /** The network has not answered yet: the wheel turns and the counter runs. */
  waiting?: boolean;
  /** Offers to pull the pin and show what one signature can do. */
  pullable?: boolean;
};

/** The answer as a machine in a recess: pins fall into the axle, and the counter clicks once for each. */
export function Machine({ id, state, figure, children, tag, plate, waiting = false, pullable = false }: MachineProps) {
  const scene = useRef<HTMLDivElement>(null);
  const swap = useSwap(scene);
  const landings = pinFalls(pinCount(state)).map((t) => t + PIN_LANDS);
  const [hint, setHint] = useState(false);

  return (
    <div className="bay" data-waiting={waiting || undefined} data-tagged={tag !== undefined || undefined} style={{ "--count-time": `${lasts(landings)}ms` } as CSSProperties}>
      <style>{timeline(id, landings)}</style>
      {tag && <p className="bay-tag">{tag}</p>}
      <div ref={scene} className="bay-scene" data-moving={swap.stage === "moving" || undefined} data-hint={(hint && swap.stage === "before") || undefined}>
        <div className="bay-thud" style={{ animationName: landings.length > 0 ? `${id}-thud` : "none" }}>
          <Rig id={id} state={state} swapped={swap.swapped} className="rig block h-auto w-full overflow-visible" />
        </div>
      </div>
      <div className="bay-readout" data-counted={figure !== null || waiting || undefined}>
        {(figure !== null || waiting) && <Counter id={id} figure={figure} waiting={waiting} animated={landings.length > 0} />}
        <div className="min-w-0">{children}</div>
      </div>
      {(plate || pullable) && (
        <div className="bay-plate">
          <div className="min-w-0" role={pullable ? "status" : undefined}>
            {swap.stage === "before" ? plate : swap.stage === "moving" ? "One signature…" : "Same address, different code. Nobody else was asked."}
          </div>
          {pullable && (
            <button
              type="button"
              onClick={swap.run}
              onPointerEnter={() => setHint(true)}
              onPointerLeave={() => setHint(false)}
              onFocus={() => setHint(true)}
              onBlur={() => setHint(false)}
              aria-disabled={swap.stage === "moving"}
              className="key key-green shrink-0"
            >
              {swap.stage === "after" ? "Put it back" : "Pull the pin"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** A numbered drum behind a window, as on an old counting machine. */
function Counter({ id, figure, waiting, animated }: { id: string; figure: string | null; waiting: boolean; animated: boolean }) {
  const count = Number(figure ?? 9);
  const cells = Array.from({ length: count + 1 }, (_, i) => i);
  return (
    <div className="counter" aria-hidden="true" data-wide={count > 9 || undefined}>
      <div
        className="counter-drum"
        style={{
          transform: `translateY(${(-100 * count) / cells.length}%)`,
          animationName: waiting ? "counter-run" : animated ? `${id}-drum` : "none",
        }}
      >
        {cells.map((n) => (
          // Drawn by the stylesheet, so a reader of the page's text gets the count once, not every digit on the drum.
          <span key={n} data-digit={n} />
        ))}
      </div>
    </div>
  );
}

const lasts = (landings: number[]) => (landings.at(-1) ?? 0) + PIN_SETTLES;

/**
 * The counter and the shake are both driven by the moments the pins land, so the three
 * can never drift apart. Written on the server, so they run without waiting for scripts.
 */
function timeline(id: string, landings: number[]): string {
  if (landings.length === 0) return "";
  const total = lasts(landings);
  const at = (ms: number) => `${((ms / total) * 100).toFixed(2)}%`;
  const cell = (n: number) => `transform:translateY(${((-100 * n) / (landings.length + 1)).toFixed(3)}%)`;
  // Pins that land close together share a click, so no keyframe comes before the last one ended.
  const step = (i: number) => Math.min(170, (landings[i + 1] ?? Infinity) - landings[i]! - 4);
  const drum = landings.map((t, i) => `${at(t)}{${cell(i)};animation-timing-function:cubic-bezier(.3,1.5,.5,1)}${at(t + step(i))}{${cell(i + 1)}}`);
  const heavy = landings.length > 6 ? 1.2 : 3;
  const thud = landings.map((t, i) => {
    const s = step(i);
    return `${at(t)}{transform:none}${at(t + s * 0.2)}{transform:translateY(${heavy}px)}${at(t + s * 0.9)}{transform:none}`;
  });
  return `@keyframes ${id}-drum{0%{${cell(0)}}${drum.join("")}}@keyframes ${id}-thud{${thud.join("")}}`;
}

const PULL = 460;
const SLIDE = 700;
/** Far enough for the wheel to pass behind the edge of the recess. */
const AWAY = 860;

const easeIn = (t: number) => t * t;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** One pin comes out, the wheel slides off the axle and another takes its place. */
function useSwap(scene: RefObject<HTMLDivElement | null>) {
  const frame = useRef(0);
  const [stage, setStage] = useState<"before" | "moving" | "after">("before");
  const [swapped, setSwapped] = useState(false);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function place(pinUp: number, away: number) {
    const root = scene.current;
    if (!root) return;
    for (const part of root.querySelectorAll<SVGGElement>('[data-rig="pin"]')) {
      part.setAttribute("transform", `translate(0 ${-pinUp * 420})`);
    }
    for (const part of root.querySelectorAll<SVGGElement>('[data-rig="shadow"]')) {
      part.style.opacity = String(Math.max(0, 1 - pinUp * 5));
    }
    for (const part of root.querySelectorAll('[data-rig="wheel"], [data-rig="edge"]')) {
      part.setAttribute("transform", `translate(${-away} 0)`);
    }
    root.querySelector('[data-rig="spokes"]')?.setAttribute("transform", `rotate(${-away / 5})`);
  }

  function run() {
    if (stage === "moving") return;
    const back = stage === "after";
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSwapped(!back);
      setStage(back ? "before" : "after");
      return;
    }
    setStage("moving");
    const started = performance.now();
    let changed = false;
    const step = (now: number) => {
      const t = now - started;
      if (t < PULL) place(easeOut(t / PULL), 0);
      else if (t < PULL + SLIDE) place(1, easeIn((t - PULL) / SLIDE) * AWAY);
      else if (t < PULL + SLIDE * 2) {
        if (!changed) {
          changed = true;
          setSwapped(!back);
        }
        place(1, (1 - easeOut((t - PULL - SLIDE) / SLIDE)) * AWAY);
      } else if (t < PULL + SLIDE * 2 + PIN_LANDS) place(1 - easeIn((t - PULL - SLIDE * 2) / PIN_LANDS), 0);
      else {
        place(0, 0);
        scene.current?.firstElementChild?.animate(
          [{ transform: "none" }, { transform: "translateY(3px)", offset: 0.2 }, { transform: "none" }],
          { duration: 170 },
        );
        setStage(back ? "before" : "after");
        return;
      }
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }

  return { stage, swapped, run };
}
