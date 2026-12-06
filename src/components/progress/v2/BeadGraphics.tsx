import type { BeadState } from "@/lib/progressHelpers";

/**
 * Glossy SVG beads. Volume comes from one radial gradient (soft highlight top-left, darker
 * edge bottom-right) plus a small specular ellipse — no images.
 *
 * Colours come from --bead-* and --gold-300 tokens (progress-tokens.css). Render <BeadDefs>
 * once per <svg> with a unique `id` (useId), then <Bead defsId={id}> for each bead.
 */

export function BeadDefs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={`${id}-full`} cx="0.34" cy="0.3" r="0.82" fx="0.3" fy="0.26">
        <stop offset="0" style={{ stopColor: "var(--bead-full-hi)" }} />
        <stop offset="0.38" style={{ stopColor: "var(--bead-full-mid)" }} />
        <stop offset="1" style={{ stopColor: "var(--bead-full-lo)" }} />
      </radialGradient>
      <radialGradient id={`${id}-fard`} cx="0.34" cy="0.3" r="0.82" fx="0.3" fy="0.26">
        <stop offset="0" style={{ stopColor: "var(--bead-hi)" }} />
        <stop offset="0.38" style={{ stopColor: "var(--bead-mid)" }} />
        <stop offset="1" style={{ stopColor: "var(--bead-lo)" }} />
      </radialGradient>
      <radialGradient id={`${id}-qaza`} cx="0.34" cy="0.3" r="0.82" fx="0.3" fy="0.26">
        <stop offset="0" style={{ stopColor: "var(--bead-qaza-hi)" }} />
        <stop offset="0.4" style={{ stopColor: "var(--bead-qaza-mid)" }} />
        <stop offset="1" style={{ stopColor: "var(--bead-qaza-lo)" }} />
      </radialGradient>
      <radialGradient id={`${id}-glow`} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0.45" style={{ stopColor: "var(--bead-full-ring)", stopOpacity: 0.48 }} />
        <stop offset="1" style={{ stopColor: "var(--bead-full-ring)", stopOpacity: 0 }} />
      </radialGradient>
      <linearGradient id={`${id}-tassel`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" style={{ stopColor: "var(--gold-300)" }} />
        <stop offset="1" style={{ stopColor: "var(--gold-500)" }} />
      </linearGradient>
    </defs>
  );
}

function Gloss({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const gx = cx - r * 0.32;
  const gy = cy - r * 0.4;
  return (
    <ellipse
      cx={gx}
      cy={gy}
      rx={r * 0.42}
      ry={r * 0.22}
      fill="#ffffff"
      opacity={0.38}
      transform={`rotate(-28 ${gx} ${gy})`}
    />
  );
}

export interface BeadProps {
  state: BeadState;
  cx: number;
  cy: number;
  r?: number;
  defsId: string;
}

export function Bead({ state, cx, cy, r = 12, defsId }: BeadProps) {
  const fill = (k: "full" | "fard" | "qaza") => `url(#${defsId}-${k})`;

  switch (state) {
    case "fard":
      return (
        <g>
          <circle cx={cx} cy={cy} r={r} fill={fill("fard")} />
          <Gloss cx={cx} cy={cy} r={r} />
        </g>
      );

    case "full":
      return (
        <g>
          <circle cx={cx} cy={cy} r={r * 1.55} fill={`url(#${defsId}-glow)`} />
          <circle cx={cx} cy={cy} r={r} fill={fill("full")} />
          <Gloss cx={cx} cy={cy} r={r} />
          <circle
            cx={cx}
            cy={cy}
            r={r - 1}
            fill="none"
            style={{ stroke: "var(--bead-full-ring)" }}
            strokeWidth={1.75}
          />
        </g>
      );

    case "qaza":
      return (
        <g>
          <circle cx={cx} cy={cy} r={r} fill={fill("qaza")} />
          <Gloss cx={cx} cy={cy} r={r} />
          <circle cx={cx} cy={cy} r={r * 0.16} fill="#5c190c" opacity={0.55} />
        </g>
      );

    case "excused":
      return (
        <g>
          <circle
            cx={cx}
            cy={cy}
            r={r - 0.75}
            fill="rgba(255,255,255,0.05)"
            stroke="rgba(255,255,255,0.6)"
            strokeWidth={1.5}
          />
          <path
            d={`M${cx - r * 0.34} ${cy}H${cx + r * 0.34}`}
            stroke="rgba(255,255,255,0.8)"
            strokeWidth={1.75}
            strokeLinecap="round"
          />
        </g>
      );

    case "today-open":
      return (
        <g>
          <circle
            className="pg-pulse"
            cx={cx}
            cy={cy}
            r={r - 0.75}
            fill="none"
            stroke="rgba(255,255,255,0.7)"
            strokeWidth={1.5}
          />
          <circle
            cx={cx}
            cy={cy}
            r={r - 0.75}
            fill="var(--bead-empty-fill)"
            stroke="rgba(255,255,255,0.9)"
            strokeWidth={1.5}
            strokeDasharray="3.2 3"
          />
        </g>
      );

    case "future":
      return (
        <circle
          cx={cx}
          cy={cy}
          r={r - 0.75}
          fill="none"
          style={{ stroke: "var(--bead-future-stroke)" }}
          strokeWidth={1.25}
        />
      );

    case "none":
    default:
      return (
        <circle
          cx={cx}
          cy={cy}
          r={r - 0.75}
          style={{
            fill: "var(--bead-empty-fill)",
            stroke: "var(--bead-empty-stroke)",
          }}
          strokeWidth={1.5}
        />
      );
  }
}

/** Small standalone bead for legends: one <svg>, its own defs. */
export function BeadIcon({ state, size = 24, id }: { state: BeadState; size?: number; id: string }) {
  const r = 12;
  const box = state === "full" ? r * 1.55 * 2 : r * 2 + 4; // room for the gold glow
  const half = box / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${box} ${box}`} aria-hidden="true" focusable="false">
      <BeadDefs id={id} />
      <Bead state={state} cx={half} cy={half} r={r} defsId={id} />
    </svg>
  );
}

/** Small gold tassel at the start of the mala thread. */
export function Tassel({ x, y, defsId }: { x: number; y: number; defsId: string }) {
  const fill = `url(#${defsId}-tassel)`;
  return (
    <g transform={`translate(${x - 14} ${y})`} aria-hidden="true">
      <line x1={14} y1={0} x2={4} y2={0} stroke="var(--thread)" strokeWidth={1.5} />
      <circle cx={3} cy={0} r={3} fill={fill} />
      <path d="M2 2 L-4 14 M3 3 L1 16 M4 2 L6 14" stroke={fill} strokeWidth={1.6} strokeLinecap="round" />
    </g>
  );
}
