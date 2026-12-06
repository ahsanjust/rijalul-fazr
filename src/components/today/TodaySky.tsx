"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { PhaseKey } from "@/lib/prayerPhase";

const cx = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(" ");

export interface TodaySkySlotProps {
  /** Current phase from getPhase(). Changing it cross-fades the sky over 600ms. */
  phase: PhaseKey;
  /** The NowCard. It overlaps the lower 40px of the band so it sits on the horizon. */
  card: ReactNode;
  /** AppBar + NowHero, rendered on the sky. */
  children: ReactNode;
  className?: string;
}

/**
 * Sky band wrapper. Owns the gradient layers, the phase cross-fade, and the
 * data-phase attribute that scopes the --sky-* tokens for everything inside.
 * Layout heights never depend on the phase, so nothing jumps at a boundary.
 */
export function TodaySkyBackdrop({ phase }: { phase: PhaseKey }) {
  const [shown, setShown] = useState<PhaseKey>(phase);
  const [leaving, setLeaving] = useState<PhaseKey | null>(null);

  if (phase !== shown) {
    setLeaving(shown);
    setShown(phase);
  }

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setLeaving(null), 650);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {leaving ? (
        <div key={`out-${leaving}`} data-phase={leaving} className="rf-sky-layer" />
      ) : null}
      <div
        key={shown}
        data-phase={shown}
        className={cx("rf-sky-layer", leaving && "rf-sky-layer-in")}
      />
    </div>
  );
}

export function TodaySky({ phase, card, children, className }: TodaySkySlotProps) {
  const [shown, setShown] = useState<PhaseKey>(phase);
  const [leaving, setLeaving] = useState<PhaseKey | null>(null);

  // Derive during render (no effect needed): remember the old phase as the layer underneath.
  if (phase !== shown) {
    setLeaving(shown);
    setShown(phase);
  }

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setLeaving(null), 650);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  return (
    <section data-phase={shown} className={cx("relative isolate", className)}>
      <div className="relative isolate pb-[var(--rf-sky-overlap)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          {/* Old sky stays underneath; the new one fades in on top (reduced motion: instant). */}
          {leaving ? (
            <div key={`out-${leaving}`} data-phase={leaving} className="rf-sky-layer" />
          ) : null}
          <div
            key={shown}
            data-phase={shown}
            className={cx("rf-sky-layer", leaving && "rf-sky-layer-in")}
          />
        </div>
        <div className="px-4 pb-6 md:px-6">{children}</div>
      </div>
      <div className="relative z-10 -mt-[var(--rf-sky-overlap)] px-4 md:px-6">{card}</div>
    </section>
  );
}
