"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  getUnseenMilestone,
  milestonesToMarkSeen,
  type Milestone,
} from "@/lib/progressHelpers";

const KEY = "rf.progress.milestones.seen";
const CHANGE = "rf-milestones-changed";

function read(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]"; // storage blocked (private mode, quota) → behave as "nothing seen"
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function parse(raw: string): number[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((v): v is number => typeof v === "number") : [];
  } catch {
    return [];
  }
}

/**
 * Which milestone banner to show (if any) and how to dismiss it. Dismissal is stored in
 * localStorage per milestone, so each banner shows once. On the server the snapshot is
 * `null`, so no banner is rendered until the client knows what was already seen.
 */
export function useMilestoneBanner(streak: number): {
  milestone: Milestone | null;
  dismiss: (milestone: Milestone) => void;
} {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const milestone = useMemo(
    () => (raw === null ? null : getUnseenMilestone(streak, parse(raw))),
    [raw, streak]
  );

  const dismiss = useCallback((m: Milestone) => {
    try {
      const seen = new Set(parse(read()));
      for (const x of milestonesToMarkSeen(m)) seen.add(x);
      window.localStorage.setItem(KEY, JSON.stringify([...seen].sort((a, b) => a - b)));
    } catch {
      /* ignore: worst case the banner shows again next session */
    }
    window.dispatchEvent(new Event(CHANGE));
  }, []);

  return { milestone, dismiss };
}
