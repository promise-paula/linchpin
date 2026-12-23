import type { ReactNode } from "react";
import type { Verdict } from "@/linchpin/types";
import { paint, type Paint } from "@/lib/palette";

/**
 * The verdict as a wheel on its axle. The wheel is the contract's code. Each pin is a
 * signature: pull them all and the wheel comes off.
 */
export type RigState =
  | { kind: "pins"; count: number; delayed: boolean }
  /** The pin is chained to another contract, drawn as a smaller wheel. */
  | { kind: "chained" }
  /** The pin has lost its head, so nobody can pull it. */
  | { kind: "sheared" }
  /** The hole is empty. Anyone can take the wheel off. */
  | { kind: "empty" }
  /** A collar is welded on where the pin would go. There is nothing to pull. */
  | { kind: "riveted" }
  /** There is a pin, and Linchpin could not see it. */
  | { kind: "unseen" };

export function rigFor(verdict: Verdict): RigState {
  switch (verdict.kind) {
    case "signatures":
      return { kind: "pins", count: verdict.count, delayed: verdict.effect === "starts" };
    case "contract":
      return { kind: "chained" };
    case "locked":
      return { kind: "sheared" };
    case "anyone":
      return { kind: "empty" };
    case "fixed":
      return { kind: "riveted" };
    case "unknown":
      return { kind: "unseen" };
  }
}

const CY = 310;
const CX = 600;
/** Where the hub meets the axle, and the first pin's place on it. */
const HUB_FACE = 530;
const FIRST_PIN = 452;
/** Every circle facing left is drawn this much narrower than it is tall. */
const SQUASH = 0.4;
const AXLE = 44;
export const RIG_VIEW = { width: 800, height: 620 };

type Tone = { body: string; shade: string; light: string };

// Plain functions returning elements, not components, so the link-preview renderer can draw them.
//
// Lighting: one lamp, above and to the left. Every part is a flat colour with the same few
// black-and-white overlays on top, so a wheel of any colour is lit in the same way.

const stop = (at: number, tint: "#fff" | "#000", opacity: number) => (
  <stop key={at} offset={at} stopColor={tint} stopOpacity={opacity} />
);

function lighting(id: string): ReactNode {
  return (
    <>
      <linearGradient id={`${id}-steel`} x1="0" y1="0" x2="0" y2="1">
        {[stop(0, "#000", 0.5), stop(0.07, "#000", 0.12), stop(0.17, "#fff", 0.2), stop(0.25, "#fff", 0.82), stop(0.34, "#fff", 0.28), stop(0.5, "#000", 0.02), stop(0.74, "#000", 0.42), stop(0.92, "#000", 0.66), stop(1, "#000", 0.46)]}
      </linearGradient>
      <linearGradient id={`${id}-enamel`} x1="0" y1="0" x2="0" y2="1">
        {[stop(0, "#000", 0.22), stop(0.1, "#000", 0), stop(0.185, "#fff", 0.1), stop(0.2, "#fff", 0.95), stop(0.27, "#fff", 0.95), stop(0.29, "#fff", 0.12), stop(0.52, "#000", 0.05), stop(0.8, "#000", 0.36), stop(1, "#000", 0.5)]}
      </linearGradient>
      <linearGradient id={`${id}-face`} x1="0" y1="0" x2="1" y2="1">
        {[stop(0, "#fff", 0.5), stop(0.4, "#fff", 0), stop(0.6, "#000", 0.02), stop(1, "#000", 0.36)]}
      </linearGradient>
      <linearGradient id={`${id}-tread`} x1="0" y1="0" x2="0" y2="1">
        {[stop(0, "#fff", 0.35), stop(0.12, "#000", 0.02), stop(0.5, "#000", 0.3), stop(1, "#000", 0.62)]}
      </linearGradient>
      <linearGradient id={`${id}-shaft`} x1="0" y1="0" x2="1" y2="0">
        {[stop(0, "#000", 0.22), stop(0.16, "#fff", 0.1), stop(0.24, "#fff", 0.85), stop(0.38, "#fff", 0.75), stop(0.46, "#fff", 0.05), stop(0.68, "#000", 0.26), stop(1, "#000", 0.52)]}
      </linearGradient>
      <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="13" />
      </filter>
    </>
  );
}

/** Part of a circle facing left, from one angle to another, in degrees clockwise from the right. */
function arc(cx: number, r: number, from: number, to: number, squash = SQUASH): string {
  const at = (deg: number) => {
    const t = (deg * Math.PI) / 180;
    return `${(cx + r * squash * Math.cos(t)).toFixed(1)} ${(CY + r * Math.sin(t)).toFixed(1)}`;
  };
  return `M${at(from)}A${(r * squash).toFixed(1)} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${at(to)}`;
}

function cylinder(id: string, x1: number, x2: number, r: number, { body, light }: Tone, finish: "steel" | "enamel", face = light): ReactNode {
  const rx = r * SQUASH;
  const side = `M${x1} ${CY - r}H${x2}A${rx} ${r} 0 0 1 ${x2} ${CY + r}H${x1}Z`;
  return (
    <>
      <path d={side} fill={body} />
      <path d={side} fill={`url(#${id}-${finish})`} />
      {finish === "steel" && brushed(x1, x2, r)}
      <ellipse cx={x1} cy={CY} rx={rx} ry={r} fill={face} />
      <ellipse cx={x1} cy={CY} rx={rx} ry={r} fill={`url(#${id}-face)`} />
      <path d={arc(x1, r - 1.5, 150, 290)} fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="2.5" />
    </>
  );
}

/** The fine lines a wire brush leaves along the metal. Fixed, so the drawing never flickers. */
function brushed(x1: number, x2: number, r: number): ReactNode {
  return [-0.82, -0.7, -0.52, -0.38, -0.2, -0.06, 0.1, 0.24, 0.4, 0.55, 0.7, 0.86].map((t, i) => (
    <path key={t} d={`M${x1 + r * SQUASH} ${(CY + r * t).toFixed(1)}H${x2}`} fill="none" stroke={i % 3 ? "#fff" : "#000"}
      strokeOpacity={i % 3 ? 0.13 : 0.16} strokeWidth="1" strokeDasharray={`${90 + ((i * 37) % 80)} ${8 + ((i * 13) % 21)} ${40 + ((i * 53) % 60)} 5`} />
  ));
}

function axle(id: string, steel: Tone): ReactNode {
  return (
    <>
      {cylinder(id, 70, 660, AXLE, steel, "steel")}
      {[0.74, 0.5].map((k) => (
        <ellipse key={k} cx={70} cy={CY} rx={AXLE * SQUASH * k} ry={AXLE * k} fill="none" stroke="#000" strokeOpacity="0.2" strokeWidth="1.5" />
      ))}
      <ellipse cx={70} cy={CY} rx={3.4} ry={8.5} fill="#000" fillOpacity="0.55" />
    </>
  );
}

function wheel(id: string, { body, shade, light }: Tone, lining: string, hole: string): ReactNode {
  const ring = (r: number, x = CX) =>
    `M${x} ${CY - r}A${r * SQUASH} ${r} 0 1 1 ${x} ${CY + r}A${r * SQUASH} ${r} 0 1 1 ${x} ${CY - r}Z`;
  const tread = `M${CX} ${CY - 285}h42a114 285 0 0 1 0 570h-42a114 285 0 0 0 0 -570Z`;
  const inside = `${ring(262, CX + 30)}${ring(232, CX + 30)}`;
  return (
    <>
      <ellipse cx={CX + 66} cy={CY + 40} rx={128} ry={288} fill="#000" fillOpacity="0.42" filter={`url(#${id}-soft)`} />
      <path d={inside} fillRule="evenodd" fill={shade} />
      <path d={inside} fillRule="evenodd" fill="#000" fillOpacity="0.34" />
      <path d={tread} fill={shade} />
      <path d={tread} fill={`url(#${id}-tread)`} />

      <g transform={`translate(${CX} ${CY}) scale(${SQUASH} 1)`}>
        <g data-rig="spokes">
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 30 + 8})`}>
              <path d="M66 -14L240 -20V20L66 14Z" fill={body} />
              <path d="M66 -14L240 -20V-11L66 -7ZM66 14L240 20V11L66 7Z" fill={shade} />
              <path d="M96 0H226" stroke={light} strokeWidth="6" strokeLinecap="round" />
            </g>
          ))}
        </g>
      </g>

      <path d={`${ring(285)}${ring(230)}`} fillRule="evenodd" fill={body} />
      <path d={`${ring(285)}${ring(230)}`} fillRule="evenodd" fill={`url(#${id}-face)`} />
      <path d={ring(258)} fill="none" stroke={lining} strokeWidth="5" />
      <path d={arc(CX, 282, 165, 318)} fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="3.5" />
      <path d={arc(CX, 282, 345, 500)} fill="none" stroke="#000" strokeOpacity="0.26" strokeWidth="5" />
      <path d={arc(CX, 233, 165, 325)} fill="none" stroke="#000" strokeOpacity="0.4" strokeWidth="5" />
      <path d={arc(CX, 233, 350, 480)} fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="3" />
      <path d={arc(CX, 271, 204, 236)} fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
      <path d={arc(CX, 271, 242, 246)} fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />

      {cylinder(id, 588, 606, 104, { body, shade, light }, "enamel", body)}
      <ellipse cx={592} cy={CY + 7} rx={90 * SQUASH} ry={90} fill="#000" fillOpacity="0.28" />
      {cylinder(id, HUB_FACE, 592, 82, { body, shade, light }, "enamel")}
      <ellipse cx={HUB_FACE} cy={CY} rx={65 * SQUASH} ry={65} fill="none" stroke={lining} strokeWidth="4.5" />
      <ellipse cx={HUB_FACE} cy={CY} rx={(AXLE + 5) * SQUASH} ry={AXLE + 5} fill="#000" fillOpacity="0.45" />
      <ellipse cx={HUB_FACE} cy={CY} rx={AXLE * SQUASH} ry={AXLE} fill={hole} />
    </>
  );
}

/** One pin, whole. Clips on its parents hide the part that is inside the axle. */
function pin(id: string, x: number, c: Paint, scale = 1): ReactNode {
  const top = CY - 116;
  const half = 12.5 * scale;
  const r = 30 * scale;
  const y = top - 33 * scale;
  const shaft = `M${x - half} ${top}h${half * 2}v208l${-half} 17l${-half} -17Z`;
  const turn = (from: number, to: number, radius: number) => {
    const at = (deg: number) => `${(x + radius * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(y + radius * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
    return `M${at(from)}A${radius} ${radius} 0 0 1 ${at(to)}`;
  };
  return (
    <>
      <path d={shaft} fill={c.pin} />
      <path d={shaft} fill={`url(#${id}-shaft)`} />
      <rect x={x - 17 * scale} y={top - 5 * scale} width={34 * scale} height={13 * scale} rx={5 * scale} fill={c.pin} />
      <rect x={x - 17 * scale} y={top - 5 * scale} width={34 * scale} height={13 * scale} rx={5 * scale} fill={`url(#${id}-shaft)`} />
      <circle cx={x} cy={y} r={r} fill="none" stroke={c["pin-shade"]} strokeWidth={16 * scale} />
      <circle cx={x - 1 * scale} cy={y - 1.2 * scale} r={r} fill="none" stroke={c.pin} strokeWidth={12.5 * scale} />
      <path d={turn(15, 100, r + 3 * scale)} fill="none" stroke="#000" strokeOpacity="0.25" strokeWidth={6 * scale} strokeLinecap="round" />
      <path d={turn(196, 258, r + 1.5 * scale)} fill="none" stroke="#fff" strokeOpacity="0.92" strokeWidth={4.2 * scale} strokeLinecap="round" />
      <path d={turn(28, 66, r - 2.5 * scale)} fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth={3 * scale} strokeLinecap="round" />
    </>
  );
}

function hole(x: number, c: Paint, scale = 1): ReactNode {
  return (
    <g key={x}>
      <ellipse cx={x} cy={CY - 33} rx={21 * scale} ry="8" fill={c["field-deep"]} />
      <path d={`M${x - 20 * scale} ${CY - 31}A${20 * scale} 8 0 0 0 ${x + 20 * scale} ${CY - 31}`} fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="1.8" />
    </g>
  );
}

/** The pin blocks the lamp, so its shadow lies across the axle, down and to the right. */
function pinShadow(x: number, scale: number): ReactNode {
  return <path d={`M${x + 2 * scale} ${CY - 31}L${x + 20 * scale} ${CY - 33}L${x + 48 * scale} ${CY + 41}L${x + 24 * scale} ${CY + 43}Z`} fill="#000" fillOpacity="0.4" />;
}

function chain(c: Paint): ReactNode {
  const [x0, y0, x1, y1] = [FIRST_PIN - 34, CY - 158, 214, 128];
  const links = 9;
  const angle = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  return Array.from({ length: links }, (_, i) => {
    const t = (i + 0.5) / links;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 34;
    const tilt = angle + Math.cos(t * Math.PI) * -22;
    const flat = i % 2 === 1;
    return (
      <g key={i} transform={`rotate(${tilt} ${x} ${y})`} fill="none">
        <ellipse cx={x} cy={y} rx="19" ry={flat ? 4 : 10} stroke={c["steel-shade"]} strokeWidth="7.5" />
        <ellipse cx={x} cy={y} rx="19" ry={flat ? 4 : 10} stroke={flat ? c["steel-light"] : c.steel} strokeWidth="4" />
      </g>
    );
  });
}

function smallWheel(id: string, c: Paint): ReactNode {
  const [x, y] = [142, 118];
  return (
    <g>
      <circle cx={x + 16} cy={y + 18} r="72" fill="#000" fillOpacity="0.4" filter={`url(#${id}-soft)`} />
      <circle cx={x + 3} cy={y + 4} r="66" fill="none" stroke={c["cream-shade"]} strokeWidth="18" />
      {[0, 30, 60, 90, 120, 150].map((a) => (
        <path key={a} d={`M${x - 60} ${y}h120`} stroke={c["cream-shade"]} strokeWidth="8" transform={`rotate(${a} ${x} ${y})`} />
      ))}
      <circle cx={x} cy={y} r="66" fill="none" stroke={c.cream} strokeWidth="16" />
      <path d={`M${x - 57} ${y - 38}A68 68 0 0 1 ${x - 14} ${y - 67}`} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <circle cx={x + 2} cy={y + 3} r="23" fill={c["cream-shade"]} />
      <circle cx={x} cy={y} r="22" fill={c["cream-light"]} />
      <circle cx={x} cy={y} r="9" fill={c["field-deep"]} />
    </g>
  );
}

/** A hexagonal nut on the axle: one more step before the wheel can come off. */
function nut(id: string, c: Paint, steel: Tone): ReactNode {
  return (
    <>
      <path d={`M156 ${CY - 70}L198 ${CY + 36}L172 ${CY + 43}L140 ${CY}Z`} fill="#000" fillOpacity="0.32" />
      <path d={`M104 ${CY - 72}h52l25 36h-52Z`} fill={c["cream-light"]} />
      <path d={`M129 ${CY - 36}h52v72h-52Z`} fill={c.steel} />
      <path d={`M129 ${CY + 36}h52l-25 36h-52Z`} fill={c["steel-shade"]} />
      <path d={`M129 ${CY + 36}h52l-25 36h-52Z`} fill="#000" fillOpacity="0.35" />
      <path d={`M104 ${CY - 72}l25 36v72l-25 36l-25 -36v-72Z`} fill={c["steel-light"]} />
      <path d={`M104 ${CY - 72}l25 36v72l-25 36l-25 -36v-72Z`} fill={`url(#${id}-face)`} />
      <path d={`M79 ${CY + 34}v-70l25 -35h50`} fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="2.5" />
      {cylinder(id, 66, 104, AXLE, steel, "steel")}
    </>
  );
}

/** A collar with a bead of weld where it meets the axle, in the pin's place. */
function weldedCollar(id: string, c: Paint, steel: Tone): ReactNode {
  const x = 424;
  return (
    <>
      {cylinder(id, x, 512, 74, steel, "steel")}
      {Array.from({ length: 13 }, (_, i) => {
        const a = ((80 + i * 16.7) * Math.PI) / 180;
        const [bx, by] = [x + (AXLE + 7) * SQUASH * Math.cos(a), CY + (AXLE + 7) * Math.sin(a)];
        return (
          <g key={i}>
            <ellipse cx={bx} cy={by} rx="8.5" ry="9.5" fill={c["steel-shade"]} />
            <ellipse cx={bx - 1.5} cy={by - 2} rx="6" ry="6.5" fill={c["steel-light"]} />
            <ellipse cx={bx - 3} cy={by - 4} rx="2" ry="1.8" fill="#fff" />
          </g>
        );
      })}
      <g clipPath={`url(#${id}-stub)`}>{axle(id, steel)}</g>
    </>
  );
}

type RigProps = {
  state: RigState;
  /** Unique on the page: the drawing's clips and lighting are looked up by it. */
  id: string;
  colours?: Paint;
  /** Draws the wheel in red: other code, on the same axle. */
  swapped?: boolean;
  /** Draws the pins half out of their holes. */
  lifted?: boolean;
  className?: string;
  /** Drawing width in pixels, for link previews. */
  width?: number;
};

export function Rig({ state, id, colours: c = paint, swapped = false, lifted = false, className, width }: RigProps) {
  const steel = { body: c.steel, shade: c["steel-shade"], light: c["steel-light"] };
  const cream = { body: c.cream, shade: c["cream-shade"], light: c["cream-light"] };
  const red = { body: c.swapped, shade: c["swapped-shade"], light: c["swapped-light"] };

  const count = pinCount(state);
  const delayed = state.kind === "pins" && state.delayed;
  const room = FIRST_PIN - (delayed ? 220 : 110);
  const gap = count > 1 ? Math.min(92, room / (count - 1)) : 0;
  /** Many pins get slimmer, so each can still be counted. */
  const slim = count > 1 ? Math.min(1, gap / 76) : 1;
  const pins = Array.from({ length: count }, (_, i) => FIRST_PIN - i * gap);
  const size = width ? { width, height: (width * RIG_VIEW.height) / RIG_VIEW.width } : {};
  const falls = pinFalls(count);
  const part = (i: number) => ({
    transform: lifted ? "translate(0 -116)" : undefined,
    style: width ? undefined : { animationDelay: `${falls[i]}ms` },
  });

  return (
    <svg viewBox={`0 0 ${RIG_VIEW.width} ${RIG_VIEW.height}`} className={className} aria-hidden="true" {...size}>
      <defs>
        {lighting(id)}
        <clipPath id={`${id}-above`}>
          <path d={`M-200 -900H1000V${CY - 31}H-200Z`} />
        </clipPath>
        <clipPath id={`${id}-below`}>
          <path d={`M-200 ${CY + 20}H1000V900H-200Z`} />
        </clipPath>
        <clipPath id={`${id}-out`}>
          <path data-rig="edge" d={`M-1400 ${CY - 200}H${HUB_FACE}V${CY - AXLE}A${AXLE * SQUASH} ${AXLE} 0 0 1 ${HUB_FACE} ${CY + AXLE}V${CY + 200}H-1400Z`} />
        </clipPath>
        <clipPath id={`${id}-stub`}>
          <path d={`M0 0H424V${CY - AXLE}A${AXLE * SQUASH} ${AXLE} 0 0 1 424 ${CY + AXLE}V620H0Z`} />
        </clipPath>
      </defs>
      <path d={`M110 ${CY + 66}H660V${CY + 128}H110Z`} fill="#000" fillOpacity="0.4" filter={`url(#${id}-soft)`} />
      <g clipPath={`url(#${id}-below)`}>
        {pins.map((x, i) => (
          <g key={x} data-rig="pin" {...part(i)}>{pin(id, x, c, slim)}</g>
        ))}
        {state.kind === "sheared" && pin(id, FIRST_PIN, c)}
      </g>
      {axle(id, steel)}
      <g data-rig="wheel">{wheel(id, swapped ? red : cream, swapped ? c["swapped-shade"] : c.field, c["field-deep"])}</g>
      <g clipPath={`url(#${id}-out)`}>{axle(id, steel)}</g>
      {state.kind === "riveted" && weldedCollar(id, c, steel)}
      {pins.map((x, i) => (
        <g key={x} data-rig="shadow" {...part(i)} transform={undefined} opacity={lifted ? 0 : undefined}>{pinShadow(x, slim)}</g>
      ))}
      {pins.map((x) => hole(x, c, slim))}
      {(state.kind === "empty" || state.kind === "sheared") && hole(FIRST_PIN, c)}
      {state.kind === "sheared" && (
        <>
          <path d={`M${FIRST_PIN - 12} ${CY - 33}v-20l8 -9l6 8l10 -7v28a12 5 0 0 1 -24 0Z`} fill={c.pin} />
          <path d={`M${FIRST_PIN - 12} ${CY - 33}v-20l8 -9l6 8l10 -7v28a12 5 0 0 1 -24 0Z`} fill={`url(#${id}-shaft)`} />
        </>
      )}
      {state.kind === "unseen" && (
        <g fill="none" stroke={c.pin} strokeWidth="5" strokeDasharray="11 9">
          <circle cx={FIRST_PIN} cy={CY - 150} r="30" />
          <path d={`M${FIRST_PIN - 12} ${CY - 118}V${CY + 96}l12 16l12 -16V${CY - 118}`} />
        </g>
      )}
      <g clipPath={`url(#${id}-above)`}>
        {pins.map((x, i) => (
          <g key={x} data-rig="pin" {...part(i)}>{pin(id, x, c, slim)}</g>
        ))}
      </g>
      {state.kind === "chained" && chain(c)}
      {state.kind === "chained" && smallWheel(id, c)}
      {delayed && nut(id, c, steel)}
    </svg>
  );
}

export function pinCount(state: RigState): number {
  return state.kind === "pins" ? state.count : state.kind === "chained" ? 1 : 0;
}

/** How long one pin falls before it hits, and how long until it is still. */
export const PIN_LANDS = 300;
export const PIN_SETTLES = 480;

/** When each pin starts to fall. The gaps close up, so four pins land like a hand of cards, not a metronome. */
export function pinFalls(count: number): number[] {
  const starts: number[] = [];
  let at = 180;
  let gap = count > 8 ? 70 : 190;
  for (let i = 0; i < count; i++) {
    starts.push(Math.round(at));
    at += gap;
    gap = Math.max(28, gap * 0.8);
  }
  return starts;
}
