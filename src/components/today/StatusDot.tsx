export type StatusDotKind = "full" | "partial" | "unlogged" | "current" | "future";

export interface StatusDotProps {
  kind: StatusDotKind;
  /** `kaza` is reserved for a completed qaza waqt (spec: kaza token = kaza state only). */
  tone?: "brand" | "kaza";
  size?: number;
}

/**
 * 28px status dot. Status is never colour-only (spec section 8):
 *   full     filled disc + check
 *   partial  ring with the left half filled
 *   unlogged dashed ring (never red)
 *   current  solid ring with a centre dot
 *   future   thin empty ring
 */
export function StatusDot({ kind, tone = "brand", size = 28 }: StatusDotProps) {
  const color = tone === "kaza" ? "var(--kaza)" : "var(--brand)";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      focusable="false"
      style={{ flex: "none" }}
    >
      {kind === "full" && (
        <>
          <circle cx="14" cy="14" r="13" fill={color} />
          <path
            d="M8.5 14.5l3.8 3.8 7.2-8"
            stroke="var(--on-brand)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {kind === "partial" && (
        <>
          <path d="M14 1.75a12.25 12.25 0 000 24.5z" fill={color} />
          <circle cx="14" cy="14" r="12.25" stroke={color} strokeWidth="2" />
        </>
      )}
      {kind === "unlogged" && (
        <circle
          cx="14"
          cy="14"
          r="12.25"
          stroke="var(--ink-muted)"
          strokeWidth="2"
          strokeDasharray="3.4 3.4"
        />
      )}
      {kind === "current" && (
        <>
          <circle cx="14" cy="14" r="12.2" stroke={color} strokeWidth="2.4" />
          <circle cx="14" cy="14" r="4.6" fill={color} />
        </>
      )}
      {kind === "future" && (
        <circle cx="14" cy="14" r="12.5" stroke="var(--ink-muted)" strokeWidth="1.5" opacity="0.55" />
      )}
    </svg>
  );
}
