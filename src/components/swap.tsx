"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Rig, RIG_VIEW } from "@/components/rig";

const PULL = 420;
const ROLL = 760;
/** Far enough for the wheel to leave the widest screen we lay out for. */
const AWAY = 1700;

const easeIn = (t: number) => t * t;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * One pin comes out, the wheel rolls off and another takes its place. The section below
 * it links the testnet transactions where this really happened.
 */
export function Swap({ children }: { children: ReactNode }) {
  const scene = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const [stage, setStage] = useState<"before" | "moving" | "after">("before");
  const [swapped, setSwapped] = useState(false);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function place(pinUp: number, wheelLeft: number) {
    const root = scene.current;
    if (!root) return;
    for (const pin of root.querySelectorAll<SVGGElement>('[data-rig="pin"]')) {
      pin.setAttribute("transform", `translate(0 ${-pinUp * 420})`);
      pin.style.opacity = String(1 - Math.max(0, pinUp - 0.7) / 0.3);
    }
    for (const part of root.querySelectorAll('[data-rig="wheel"], [data-rig="edge"]')) {
      part.setAttribute("transform", `translate(${-wheelLeft} 0)`);
    }
  }

  function run() {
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
      else if (t < PULL + ROLL) place(1, easeIn((t - PULL) / ROLL) * AWAY);
      else if (t < PULL + ROLL * 2) {
        if (!changed) {
          changed = true;
          setSwapped(!back);
        }
        place(1, (1 - easeOut((t - PULL - ROLL) / ROLL)) * AWAY);
      } else if (t < PULL * 2 + ROLL * 2) place(1 - easeOut((t - PULL - ROLL * 2) / PULL), 0);
      else {
        place(0, 0);
        setStage(back ? "before" : "after");
        return;
      }
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }

  return (
    <div>
      <div ref={scene} className="-mr-10 lg:-mr-4 lg:-ml-8" style={{ aspectRatio: `${RIG_VIEW.width} / ${RIG_VIEW.height}` }}>
        <Rig id="swap" state={{ kind: "pins", count: 1, delayed: false }} swapped={swapped} className="rig-count block h-auto w-full overflow-visible" />
      </div>
      {/* On a wide screen the words sit in the empty corner under the axle. */}
      <div className="relative mt-6 lg:-mt-[27%] lg:max-w-[64%]">{children}</div>
      <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="button" onClick={run} disabled={stage === "moving"} className="button button-line">
          {stage === "after" ? "Put the old code back" : "Pull the pin"}
        </button>
        <p role="status" className="max-w-[30ch]">
          {stage === "after" ? "Same address, different code. Nobody else was asked." : stage === "moving" ? "One signature…" : "See what that signature can do."}
        </p>
      </div>
    </div>
  );
}
