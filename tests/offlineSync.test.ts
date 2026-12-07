import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  clearAllPendingLogsForUser,
  listPendingLogs,
  readPendingLog,
  writePendingLog,
} from "@/lib/pendingLogs";
import {
  clearOfflineDailySnapshots,
  hasCachedOfflineDailyDay,
  readOfflineAnalyticsSnapshot,
  readOfflineDailySnapshot,
  readOfflineLeaderboardSnapshot,
  readOfflineProfileSnapshot,
  saveOfflineAnalyticsSnapshot,
  saveOfflineDailySnapshot,
  saveOfflineLeaderboardSnapshot,
  saveOfflineProfileSnapshot,
} from "@/lib/offlineSnapshot";
import type { AnalyticsApiResponse } from "@/app/api/analytics/route";
import type { LeaderboardResponse } from "@/lib/leaderboard";
import { createEmptyPrayerLog, type DailyPrayerLog } from "@/types/amal";

/** Minimal localStorage stand-in: the helpers only use the Storage surface. */
class MemoryStorage {
  private readonly items = new Map<string, string>();

  get length(): number {
    return this.items.size;
  }

  key(index: number): string | null {
    return Array.from(this.items.keys())[index] ?? null;
  }

  getItem(key: string): string | null {
    return this.items.has(key) ? (this.items.get(key) as string) : null;
  }

  setItem(key: string, value: string): void {
    this.items.set(key, String(value));
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }

  clear(): void {
    this.items.clear();
  }
}

const localStorageMock = new MemoryStorage();

function enableBrowser() {
  Object.defineProperty(globalThis, "window", {
    value: { localStorage: localStorageMock as unknown as Storage },
    configurable: true,
    writable: true,
  });
}

function disableBrowser() {
  Reflect.deleteProperty(globalThis, "window");
}

beforeEach(() => {
  localStorageMock.clear();
  enableBrowser();
});

afterEach(() => {
  localStorageMock.clear();
  disableBrowser();
});

function makeLog(dateStr: string): DailyPrayerLog {
  return createEmptyPrayerLog(dateStr);
}

test("listPendingLogs returns every buffered date sorted ascending", () => {
  const first = makeLog("2026-12-01");
  first.fajr_status = "ontime";
  const second = makeLog("2026-12-03");
  const third = makeLog("2026-12-02");
  third.dhuhr_status = "late";

  // Write out of order to prove the sort is not insertion order.
  writePendingLog("user-1", second);
  writePendingLog("user-1", first);
  writePendingLog("user-1", third);

  const drafts = listPendingLogs("user-1");

  assert.deepEqual(
    drafts.map((draft) => draft.log_date),
    ["2026-12-01", "2026-12-02", "2026-12-03"]
  );
  assert.equal(drafts[0].fajr_status, "ontime");
  assert.equal(drafts[1].dhuhr_status, "late");
  assert.equal(readPendingLog("user-1", "2026-12-02")?.dhuhr_status, "late");
});

test("listPendingLogs scopes to one user and ignores invalid entries", () => {
  writePendingLog("user-1", makeLog("2026-12-01"));
  writePendingLog("user-2", makeLog("2026-12-01"));
  writePendingLog("user-2", makeLog("2026-12-02"));

  // Corrupt payload, mismatched date, and a missing log field must all be skipped.
  localStorageMock.setItem("rf_pending_log:user-1:2026-12-04", "{not json");
  localStorageMock.setItem(
    "rf_pending_log:user-1:2026-12-05",
    JSON.stringify({ savedAt: 1, log: makeLog("2026-12-06") })
  );
  localStorageMock.setItem(
    "rf_pending_log:user-1:2026-12-07",
    JSON.stringify({ savedAt: 1 })
  );

  const drafts = listPendingLogs("user-1");
  assert.deepEqual(
    drafts.map((draft) => draft.log_date),
    ["2026-12-01"]
  );
  assert.equal(listPendingLogs("user-2").length, 2);
  assert.deepEqual(listPendingLogs("user-unknown"), []);
});

test("listPendingLogs falls into the local bucket for anonymous drafts", () => {
  writePendingLog("", makeLog("2026-12-01"));

  const drafts = listPendingLogs("");
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].log_date, "2026-12-01");
  assert.equal(listPendingLogs("user-1").length, 0);
});

test("clearAllPendingLogsForUser only drops the requested user's drafts", () => {
  writePendingLog("user-1", makeLog("2026-12-01"));
  writePendingLog("user-1", makeLog("2026-12-02"));
  writePendingLog("user-2", makeLog("2026-12-01"));

  clearAllPendingLogsForUser("user-1");

  assert.deepEqual(listPendingLogs("user-1"), []);
  assert.equal(listPendingLogs("user-2").length, 1);
});

test("clearAllPendingLogsForUser without a userId clears every draft", () => {
  writePendingLog("user-1", makeLog("2026-12-01"));
  writePendingLog("user-2", makeLog("2026-12-02"));
  writePendingLog("", makeLog("2026-12-03"));

  clearAllPendingLogsForUser();

  assert.deepEqual(listPendingLogs("user-1"), []);
  assert.deepEqual(listPendingLogs("user-2"), []);
  assert.deepEqual(listPendingLogs(""), []);
});

test("offline snapshot round-trips the saved day exactly", () => {
  const log = makeLog("2026-12-02");
  log.fajr_status = "ontime";
  log.isha_status = "late";
  log.note = "অফলাইনে লেখা";

  saveOfflineDailySnapshot({
    userId: "user-1",
    gender: "female",
    userName: "রাইসা",
    fajrGoalDays: 21,
    todayStr: "2026-12-02",
    weekCounts: { "2026-12-01": 3, "2026-12-02": 4 },
    log,
  });

  const snapshot = readOfflineDailySnapshot("2026-12-02");
  assert.ok(snapshot);
  assert.equal(snapshot.userId, "user-1");
  assert.equal(snapshot.gender, "female");
  assert.equal(snapshot.userName, "রাইসা");
  assert.equal(snapshot.fajrGoalDays, 21);
  assert.equal(snapshot.todayStr, "2026-12-02");
  assert.deepEqual(snapshot.weekCounts, {
    "2026-12-01": 3,
    "2026-12-02": 4,
  });
  assert.equal(snapshot.log.log_date, "2026-12-02");
  assert.equal(snapshot.log.fajr_status, "ontime");
  assert.equal(snapshot.log.isha_status, "late");
  assert.equal(snapshot.log.note, "অফলাইনে লেখা");
});

test("an uncached date keeps user metadata but never reuses prayers", () => {
  const log = makeLog("2026-12-02");
  log.fajr_status = "ontime";
  log.dhuhr_status = "late";
  log.note = "আজকের নোট";

  saveOfflineDailySnapshot({
    userId: "user-7",
    gender: "male",
    userName: "আবদুল্লাহ",
    fajrGoalDays: 30,
    todayStr: "2026-12-02",
    weekCounts: { "2026-12-02": 2 },
    log,
  });

  // A brand new Amal day started while offline.
  const nextDay = readOfflineDailySnapshot("2026-12-03");
  assert.ok(nextDay);
  assert.equal(nextDay.log.log_date, "2026-12-03");
  assert.equal(nextDay.log.fajr_status, "pending");
  assert.equal(nextDay.log.dhuhr_status, "pending");
  assert.equal(nextDay.log.note, "");
  assert.equal(nextDay.userId, "user-7");
  assert.equal(nextDay.gender, "male");
  assert.equal(nextDay.userName, "আবদুল্লাহ");
  assert.equal(nextDay.fajrGoalDays, 30);
  assert.equal(nextDay.todayStr, "2026-12-02");

  // With no date argument the snapshot's own day is returned.
  assert.equal(readOfflineDailySnapshot()?.log.fajr_status, "ontime");
  assert.equal(hasCachedOfflineDailyDay("2026-12-02"), true);
  assert.equal(hasCachedOfflineDailyDay("2026-12-03"), false);
});

test("readOfflineDailySnapshot returns null when nothing was persisted", () => {
  assert.equal(readOfflineDailySnapshot(), null);
  assert.equal(readOfflineDailySnapshot("2026-12-02"), null);

  localStorageMock.setItem("rf_offline_snapshot:meta", "{broken");
  assert.equal(readOfflineDailySnapshot(), null);
});

test("clearOfflineDailySnapshots wipes meta and every cached day", () => {
  saveOfflineDailySnapshot({
    userId: "user-1",
    gender: "male",
    userName: "সালমান",
    fajrGoalDays: 30,
    todayStr: "2026-12-01",
    weekCounts: {},
    log: makeLog("2026-12-01"),
  });
  saveOfflineDailySnapshot({
    userId: "user-1",
    gender: "male",
    userName: "সালমান",
    fajrGoalDays: 30,
    todayStr: "2026-12-01",
    weekCounts: {},
    log: makeLog("2026-12-02"),
  });

  assert.ok(readOfflineDailySnapshot("2026-12-02"));

  clearOfflineDailySnapshots();

  assert.equal(readOfflineDailySnapshot(), null);
  assert.equal(readOfflineDailySnapshot("2026-12-01"), null);
  assert.equal(readOfflineDailySnapshot("2026-12-02"), null);
  assert.equal(localStorageMock.length, 0);
});

test("helpers are no-ops during server rendering (no window)", () => {
  disableBrowser();

  writePendingLog("user-1", makeLog("2026-12-01"));
  saveOfflineDailySnapshot({
    userId: "user-1",
    gender: "male",
    userName: "",
    fajrGoalDays: 30,
    todayStr: "2026-12-01",
    weekCounts: {},
    log: makeLog("2026-12-01"),
  });

  assert.deepEqual(listPendingLogs("user-1"), []);
  assert.equal(readOfflineDailySnapshot(), null);

  // Storage stayed untouched, so the client phase still works afterwards.
  enableBrowser();
  writePendingLog("user-1", makeLog("2026-12-01"));
  assert.equal(listPendingLogs("user-1").length, 1);
  assert.equal(localStorageMock.length, 1);
});

test("profile, analytics, and leaderboard offline snapshots round-trip and clear on logout", () => {
  saveOfflineProfileSnapshot({
    profile: {
      id: "user-1",
      full_name: "আহসান",
      gender: "male",
      gender_locked: false,
      fajr_goal_days: 30,
      role: "member",
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    },
    email: "ahsan@example.com",
    summary: {
      totalLoggedDays: 5,
      totalPoints: 200,
      totalFullDays: 4,
      totalFajrDays: 5,
      bestFajrStreak: 5,
    },
  });

  const analyticsSample = {
    month: "2026-12",
    todayStr: "2026-12-05",
    days: [],
    recentSevenDays: [],
    waqtStats: [],
    categoryStats: [],
    loggedDaysCount: 5,
    fullDaysCount: 4,
    monthlyAveragePoints: 40,
    monthlyAveragePercent: 89,
    monthlyTotalPoints: 200,
    monthlyQazaCount: 0,
    currentFajrStreak: 5,
    bestFajrStreak: 5,
    fajrGoalDays: 30,
    fajrCompletedInWindow: 5,
    dayDetails: {},
  } as unknown as AnalyticsApiResponse;

  saveOfflineAnalyticsSnapshot("2026-12", analyticsSample);
  // Background prefetch of previous month must not hijack the default last-viewed month.
  saveOfflineAnalyticsSnapshot(
    "2026-11",
    { ...analyticsSample, month: "2026-11" },
    { updateLastMonth: false }
  );
  assert.equal(readOfflineAnalyticsSnapshot()?.data.month, "2026-12");
  assert.equal(readOfflineAnalyticsSnapshot("2026-11")?.data.month, "2026-11");

  const selfEntry: LeaderboardResponse["topEntries"][number] = {
    rank: 1,
    displayName: "আহসান",
    monthTotalPoints: 200,
    monthAveragePoints: 40,
    monthAverageScore: 89,
    monthLoggedDays: 5,
    monthFullDays: 4,
    currentFajrStreak: 5,
    isSelf: true,
  };

  const lbSample: LeaderboardResponse = {
    month: "2026-12",
    totalParticipants: 2,
    myRank: 1,
    topEntries: [selfEntry],
    myEntry: selfEntry,
  };

  saveOfflineLeaderboardSnapshot("2026-12", lbSample);

  const profileSnap = readOfflineProfileSnapshot();
  assert.ok(profileSnap);
  assert.equal(profileSnap.profile.full_name, "আহসান");
  assert.equal(profileSnap.email, "ahsan@example.com");
  assert.equal(profileSnap.summary.totalPoints, 200);

  const analyticsSnap = readOfflineAnalyticsSnapshot();
  assert.ok(analyticsSnap);
  assert.equal(analyticsSnap.data.month, "2026-12");
  assert.equal(analyticsSnap.data.monthlyTotalPoints, 200);

  const lbSnap = readOfflineLeaderboardSnapshot();
  assert.ok(lbSnap);
  assert.equal(lbSnap.data.totalParticipants, 2);
  assert.equal(lbSnap.data.myEntry?.rank, 1);
  assert.ok(lbSnap.savedAt > 0);

  // Logout wipes every snapshot key uniformly.
  clearOfflineDailySnapshots();
  assert.equal(readOfflineProfileSnapshot(), null);
  assert.equal(readOfflineAnalyticsSnapshot("2026-12"), null);
  assert.equal(readOfflineLeaderboardSnapshot("2026-12"), null);
  assert.equal(localStorageMock.length, 0);
});
