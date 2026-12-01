import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeWaqtInvariants } from "@/lib/scoring";
import {
  clearPendingLog,
  readPendingLog,
  writePendingLog,
} from "@/lib/pendingLogs";
import { createEmptyPrayerLog } from "@/types/amal";

function withMockStorage(fn: () => void) {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
  const g = globalThis as unknown as {
    window?: { localStorage: typeof mockLocalStorage };
  };
  const prevWindow = g.window;
  g.window = { localStorage: mockLocalStorage };
  try {
    fn();
  } finally {
    if (prevWindow === undefined) delete g.window;
    else g.window = prevWindow;
  }
}

test("sanitizeWaqtInvariants clears impossible sunnah/jamat flags", () => {
  const dirty = {
    ...createEmptyPrayerLog("2026-12-01"),
    fajr_status: "pending" as const,
    fajr_sunnah: true,
    fajr_jamat: true,
    dhuhr_status: "excused" as const,
    dhuhr_sunnah: true,
    dhuhr_jamat: true,
    asr_status: "ontime" as const,
    asr_sunnah: true,
    asr_jamat: true,
  };

  const clean = sanitizeWaqtInvariants(dirty);
  assert.equal(clean.fajr_sunnah, false);
  assert.equal(clean.fajr_jamat, false);
  assert.equal(clean.dhuhr_jamat, false);
  assert.equal(clean.asr_sunnah, true);
  assert.equal(clean.asr_jamat, true);
});

test("pendingLogs stores per-user drafts safely and ignores mismatches", () => {
  withMockStorage(() => {
    const logA = {
      ...createEmptyPrayerLog("2026-12-01"),
      fajr_status: "ontime" as const,
      fajr_sunnah: true,
    };

    writePendingLog("user-a", logA);
    assert.deepEqual(readPendingLog("user-a", "2026-12-01")?.fajr_status, "ontime");
    // Must stay isolated across users and dates
    assert.equal(readPendingLog("user-b", "2026-12-01"), null);
    assert.equal(readPendingLog("user-a", "2026-11-30"), null);

    clearPendingLog("user-a", "2026-12-01");
    assert.equal(readPendingLog("user-a", "2026-12-01"), null);
  });
});
