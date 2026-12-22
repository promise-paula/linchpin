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
  /** The axle end is riveted over. There is no pin to pull. */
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
/** Where the hub meets the axle, and the first pin's place on it. */
const HUB_FACE = 508;
const FIRST_PIN = 458;
/** Every circle facing left is drawn this much narrower than it is tall. */
const SQUASH = 0.4;
const AXLE = 44;
export const RIG_VIEW = { width: 800, height: 620 };

type Tone = { body: string; shade: string; light: string };

// Plain functions returning elements, not components, so the link-preview renderer can draw them.

function cylinder(x1: number, x2: number, r: number, { body, shade, light }: Tone, face = light): ReactNode {
  const rx = r * SQUASH;
  const low = r * 0.42;
  const lowX = rx * Math.sqrt(1 - 0.42 ** 2);
  return (
    <>
      <path d={`M${x1} ${CY - r}H${x2}A${rx} ${r} 0 0 1 ${x2} ${CY + r}H${x1}Z`} fill={body} />
      <path
        d={`M${x1 - lowX} ${CY + low}H${x2 + lowX}A${rx} ${r} 0 0 1 ${x2} ${CY + r}H${x1}Z`}
        fill={shade}
      />
      <path d={`M${x1} ${CY - r * 0.76}H${x2 + rx * 0.62}l${rx * 0.12} ${r * 0.2}H${x1}Z`} fill={light} />
      <ellipse cx={x1} cy={CY} rx={rx} ry={r} fill={face} />
    </>
  );
}

function wheel({ body, shade, light }: Tone, lining: string, hole: string): ReactNode {
  const cx = 600;
  const at = (r: number, a: number) =>
    `${(cx + r * SQUASH * Math.cos(a)).toFixed(1)} ${(CY + r * Math.sin(a)).toFixed(1)}`;
  const spokes = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2 + 0.13);
  const ring = (r: number, x = cx) =>
    `M${x} ${CY - r}A${r * SQUASH} ${r} 0 1 1 ${x} ${CY + r}A${r * SQUASH} ${r} 0 1 1 ${x} ${CY - r}Z`;
  return (
    <>
      <path d={`${ring(285, cx + 42)}${ring(232, cx + 30)}`} fillRule="evenodd" fill={shade} />
      <path d={`M${cx} ${CY - 285}h42v570h-42a114 285 0 0 0 0 -570Z`} fill={shade} />
      <path d={`${ring(285)}${ring(232)}`} fillRule="evenodd" fill={body} />
      <path d={ring(259)} fill="none" stroke={lining} strokeWidth="4" />
      {spokes.map((a) => (
        <path key={a} d={`M${at(70, a - 0.2)}L${at(236, a - 0.085)}L${at(236, a + 0.085)}L${at(70, a + 0.2)}Z`} fill={body} />
      ))}
      {spokes.map((a) => (
        <path key={a} d={`M${at(70, a + 0.07)}L${at(236, a + 0.03)}L${at(236, a + 0.085)}L${at(70, a + 0.2)}Z`} fill={shade} />
      ))}
      {cylinder(530, 636, 84, { body, shade, light })}
      <ellipse cx={530} cy={CY} rx={66 * SQUASH} ry={66} fill="none" stroke={lining} strokeWidth="4" />
      <ellipse cx={530} cy={CY} rx={AXLE * SQUASH} ry={AXLE} fill={hole} />
    </>
  );
}

/** One pin, whole. Clips on its parents hide the part that is inside the axle. */
function pin(x: number, c: Paint, scale = 1): ReactNode {
  const top = CY - 118;
  const half = 12 * scale;
  return (
    <>
      <path d={`M${x - half} ${top}h${half * 2}v210l${-half} 16l${-half} -16Z`} fill={c.pin} />
      <path d={`M${x + half / 4} ${top}h${half * 0.75}v210l${-half * 0.75} 12Z`} fill={c["pin-shade"]} />
      <circle cx={x} cy={top - 32 * scale} r={30 * scale} fill="none" stroke={c.pin} strokeWidth={14 * scale} />
    </>
  );
}

function hole(x: number, c: Paint, scale = 1): ReactNode {
  return <ellipse key={x} cx={x} cy={CY - 34} rx={20 * scale} ry="7" fill={c["field-deep"]} />;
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
    return (
      <ellipse key={i} cx={x} cy={y} rx="19" ry={i % 2 ? 4 : 10} transform={`rotate(${tilt} ${x} ${y})`}
        fill="none" stroke={i % 2 ? c["steel-light"] : c.steel} strokeWidth="6" />
    );
  });
}

function smallWheel(c: Paint): ReactNode {
  const [x, y] = [142, 118];
  return (
    <g>
      <circle cx={x} cy={y} r="66" fill="none" stroke={c.cream} strokeWidth="17" />
      {[0, 30, 60, 90, 120, 150].map((a) => (
        <path key={a} d={`M${x - 60} ${y}h120`} stroke={c.cream} strokeWidth="7" transform={`rotate(${a} ${x} ${y})`} />
      ))}
      <circle cx={x} cy={y} r="22" fill={c.cream} />
      <circle cx={x} cy={y} r="9" fill={c["field-deep"]} />
    </g>
  );
}

/** A hexagonal nut on the axle: one more step before the wheel can come off. */
function nut(c: Paint, steel: Tone): ReactNode {
  return (
    <>
      <path d={`M104 ${CY - 72}h52l25 36h-52Z`} fill={c["steel-light"]} />
      <path d={`M129 ${CY - 36}h52v72h-52Z`} fill={c.steel} />
      <path d={`M129 ${CY + 36}h52l-25 36h-52Z`} fill={c["steel-shade"]} />
      <path d={`M104 ${CY - 72}l25 36v72l-25 36l-25 -36v-72Z`} fill={c["cream-light"]} />
      {cylinder(66, 104, AXLE, steel)}
    </>
  );
}

type RigProps = {
  state: RigState;
  /** Unique on the page: the drawing's clips are looked up by it. */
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

  const count = state.kind === "pins" ? state.count : state.kind === "chained" ? 1 : 0;
  const delayed = state.kind === "pins" && state.delayed;
  const room = FIRST_PIN - (delayed ? 215 : 110);
  const gap = count > 1 ? Math.min(92, room / (count - 1)) : 0;
  /** Many pins get slimmer, so each can still be counted. */
  const slim = count > 1 ? Math.min(1, gap / 74) : 1;
  const pins = Array.from({ length: count }, (_, i) => FIRST_PIN - i * gap);
  const riveted = state.kind === "riveted";
  const size = width ? { width, height: (width * RIG_VIEW.height) / RIG_VIEW.width } : {};

  return (
    <svg viewBox={`0 0 ${RIG_VIEW.width} ${RIG_VIEW.height}`} className={className} aria-hidden="true" {...size}>
      <defs>
        <clipPath id={`${id}-above`}>
          <path d={`M-200 -900H1000V${CY - 32}H-200Z`} />
        </clipPath>
        <clipPath id={`${id}-below`}>
          <path d={`M-200 ${CY + 20}H1000V900H-200Z`} />
        </clipPath>
        <clipPath id={`${id}-out`}>
          <path data-rig="edge" d={`M-1400 ${CY - 200}H${HUB_FACE + 22}V${CY - AXLE}A${AXLE * SQUASH} ${AXLE} 0 0 1 ${HUB_FACE + 22} ${CY + AXLE}V${CY + 200}H-1400Z`} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-below)`}>
        {pins.map((x, i) => (
          <g key={x} data-rig="pin" transform={lifted ? "translate(0 -116)" : undefined} style={width ? undefined : { animationDelay: `${i * 70}ms` }}>{pin(x, c, slim)}</g>
        ))}
        {state.kind === "sheared" && pin(FIRST_PIN, c)}
      </g>
      {!riveted && cylinder(70, 660, AXLE, steel)}
      <g data-rig="wheel">{wheel(swapped ? red : cream, swapped ? c["swapped-shade"] : c.field, c["field-deep"])}</g>
      {riveted ? (
        <>
          <path d={`M530 ${CY - 74}C470 ${CY - 74} 440 ${CY - 40} 440 ${CY}S470 ${CY + 74} 530 ${CY + 74}A${74 * SQUASH} 74 0 0 0 530 ${CY - 74}Z`} fill={c.steel} />
          <path d={`M444 ${CY + 26}C454 ${CY + 58} 486 ${CY + 74} 530 ${CY + 74}q20 -14 27 -48Z`} fill={c["steel-shade"]} />
          <path d={`M470 ${CY - 44}q18 -14 40 -16`} stroke={c["steel-light"]} strokeWidth="10" strokeLinecap="round" fill="none" />
        </>
      ) : (
        <g clipPath={`url(#${id}-out)`}>{cylinder(70, 660, AXLE, steel)}</g>
      )}
      {pins.map((x) => hole(x, c, slim))}
      {(state.kind === "empty" || state.kind === "sheared") && hole(FIRST_PIN, c)}
      {state.kind === "sheared" && (
        <>
          <path d={`M${FIRST_PIN - 12} ${CY - 33}v-20l8 -9l6 8l10 -7v28a12 5 0 0 1 -24 0Z`} fill={c.pin} />
          <path d={`M${FIRST_PIN + 3} ${CY - 57}l9 -5v29a12 5 0 0 1 -9 4Z`} fill={c["pin-shade"]} />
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
          <g key={x} data-rig="pin" transform={lifted ? "translate(0 -116)" : undefined} style={width ? undefined : { animationDelay: `${i * 70}ms` }}>{pin(x, c, slim)}</g>
        ))}
      </g>
      {state.kind === "chained" && chain(c)}
      {state.kind === "chained" && smallWheel(c)}
      {delayed && nut(c, steel)}
    </svg>
  );
}
