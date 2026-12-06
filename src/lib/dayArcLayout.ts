import type { PrayerName } from "@/types/amal";
import type { DayTimeline } from "@/lib/prayerPhase";

/**
 * Pure geometry for the DayArc (viewBox units).
 *
 * The curve is the sun's day: a hump above the horizon between sunrise and
 * sunset, and a shallow dip below it through the night. The x-axis follows real
 * time, piecewise-linearly, between the five waqt anchors. Because a real day
 * packs Asr, Maghrib and Isha close together, anchors are relaxed so adjacent
 * nodes are never closer than MIN_GAP (>= 48 CSS px at 320px width); the marker
 * and the curve use the same warp, so they always stay consistent.
 * Sunset is approximated by the Maghrib start.
 */

export const ARC = {
  width: 340,
  height: 84,
  padX: 24,
  endPad: 8,
  horizon: 48,
  sunAmp: 34,
  moonDepth: 20,
  nodeRadius: 11,
  minGap: 56,
} as const;

export const NODE_ORDER: PrayerName[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];

export interface ArcNodePosition {
  f: number;
  x: number;
  y: number;
}

export interface ArcLayout {
  nodes: Record<PrayerName, ArcNodePosition>;
  xOf: (fraction: number) => number;
  yOf: (fraction: number) => number;
  sunriseX: number;
  sunsetX: number;
  /** SVG path for the curve between two day fractions. */
  pathBetween: (from: number, to: number, steps?: number) => string;
  /** Closed path: the daylight hump down to the horizon. */
  daylightPath: string;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const r1 = (n: number) => Math.round(n * 10) / 10;

export function layoutDayArc(timeline: DayTimeline): ArcLayout {
  const f = timeline.fractions;
  const { width, padX, endPad, horizon, sunAmp, moonDepth, minGap } = ARC;

  // Anchors: fajr, dhuhr, asr, maghrib, isha, next fajr — kept monotonic.
  const fa = [0, f.dhuhr, f.asr, f.maghrib, f.isha, 1];
  for (let i = 1; i < fa.length; i += 1) fa[i] = Math.max(fa[i], fa[i - 1]);

  const span = width - padX - endPad;
  const xs = fa.map((v) => padX + v * span);
  xs[0] = padX;
  xs[5] = width - endPad;
  const xMaxIsha = width - padX;

  // Spread violating neighbours apart symmetrically, then guarantee with a hard pass.
  for (let iter = 0; iter < 60; iter += 1) {
    for (let i = 0; i < 4; i += 1) {
      const gap = xs[i + 1] - xs[i];
      if (gap < minGap) {
        const d = (minGap - gap) / 2;
        xs[i] -= d;
        xs[i + 1] += d;
      }
    }
    xs[0] = padX;
    xs[4] = Math.min(xs[4], xMaxIsha);
  }
  for (let i = 1; i <= 4; i += 1) xs[i] = Math.max(xs[i], xs[i - 1] + minGap);
  if (xs[4] > xMaxIsha) {
    xs[4] = xMaxIsha;
    for (let i = 3; i >= 1; i -= 1) xs[i] = Math.min(xs[i], xs[i + 1] - minGap);
  }

  const xOf = (fraction: number): number => {
    const c = clamp01(fraction);
    for (let i = 0; i < fa.length - 1; i += 1) {
      if (c <= fa[i + 1]) {
        const seg = fa[i + 1] - fa[i];
        const t = seg <= 0 ? 0 : (c - fa[i]) / seg;
        return xs[i] + t * (xs[i + 1] - xs[i]);
      }
    }
    return xs[xs.length - 1];
  };

  const sr = f.sunrise;
  const ss = Math.max(f.maghrib, sr + 0.01);
  const dip = 1 + sr - ss;
  const yOf = (fraction: number): number => {
    const c = clamp01(fraction);
    if (c >= sr && c <= ss) {
      return horizon - sunAmp * Math.sin((Math.PI * (c - sr)) / (ss - sr));
    }
    const u = c > ss ? c - ss : c + 1 - ss;
    return horizon + moonDepth * Math.sin((Math.PI * u) / dip);
  };

  const pathBetween = (from: number, to: number, steps = 120): string => {
    const a = clamp01(Math.min(from, to));
    const b = clamp01(Math.max(from, to));
    if (b - a < 1e-6) return "";
    const n = Math.max(2, Math.ceil((b - a) * steps));
    let d = "";
    for (let i = 0; i <= n; i += 1) {
      const t = a + ((b - a) * i) / n;
      d += `${i === 0 ? "M" : "L"}${r1(xOf(t))} ${r1(yOf(t))}`;
    }
    return d;
  };

  const nodes = {} as Record<PrayerName, ArcNodePosition>;
  for (const key of NODE_ORDER) {
    const frac = f[key];
    nodes[key] = { f: frac, x: xOf(frac), y: yOf(frac) };
  }

  const sunriseX = xOf(sr);
  const sunsetX = xOf(ss);
  const day = pathBetween(sr, ss, 90);
  const daylightPath = day ? `${day}L${r1(sunsetX)} ${horizon}L${r1(sunriseX)} ${horizon}Z` : "";

  return { nodes, xOf, yOf, sunriseX, sunsetX, pathBetween, daylightPath };
}
