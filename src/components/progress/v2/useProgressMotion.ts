"use client";

/**
 * Motion helpers shared by the Progress components.
 *
 * "Once per session": entry animations (bead lighting, count-up) are remembered in a
 * module-level Set. It survives client-side navigation and segment/month switches, and
 * resets on a full reload — which is what "once per session" means for a PWA screen.
 */
import { useEffect, useState, useSyncExternalStore } from "react";

const played = new Set<string>();

export function hasPlayed(key: string): boolean {
  return played.has(key);
}

export function markPlayed(key: string): void {
  played.add(key);
}

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReduced(onChange: () => void): () => void {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(QUERY).matches,
    () => false
  );
}

interface CountUpOptions {
  /** Identity for "play once per session", e.g. "ledger:average". */
  playKey: string;
  /** Pass false while data is loading so the animation waits for real numbers. */
  enabled?: boolean;
  durationMs?: number;
}

/**
 * Counts from 0 to `target` the first time it runs in a session (600ms by default).
 * Under reduced motion, on later renders, month changes and background refetches it
 * returns `target` immediately — so the final value is always real text.
 */
export function useCountUp(
  target: number,
  { playKey, enabled = true, durationMs = 600 }: CountUpOptions
): number {
  const reduced = usePrefersReducedMotion();
  const [progress, setProgress] = useState(0);
  const skip = reduced || !enabled || hasPlayed(playKey);

  useEffect(() => {
    if (skip) return;
    let raf = 0;
    const startedAt = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - startedAt) / durationMs);
      setProgress(1 - Math.pow(1 - t, 3)); // ease-out cubic
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        markPlayed(playKey);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [skip, playKey, durationMs, target]);

  return skip ? target : target * progress;
}

/** 10ms tick on Android only (iOS Safari has no Vibration API; desktop gets nothing). */
export function tapHaptic(): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  if (!/android/i.test(navigator.userAgent)) return;
  navigator.vibrate(10);
}
