import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { buildLeaderboard } from "@/lib/leaderboard";
import {
  addCustomAmal,
  readCustomAmals,
  removeCustomAmal,
  restoreCustomAmalsBackup,
  serializeCustomAmalsBackup,
} from "@/lib/customAmals";
import { createEmptyPrayerLog } from "@/types/amal";

function createMockStorage() {
  const store = new Map<string, string>();
  return {
    getItem(k: string) {
      return store.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      store.set(k, String(v));
    },
    removeItem(k: string) {
      store.delete(k);
    },
  };
}

let hasMockBrowser = false;

function enableMockWindow() {
  hasMockBrowser = true;
  Object.defineProperty(globalThis, "window", {
    value: {
      localStorage: createMockStorage(),
      addEventListener() {},
      removeEventListener() {},
    },
    configurable: true,
    writable: true,
  });
}

function cleanupMockWindow() {
  if (hasMockBrowser) {
    Reflect.deleteProperty(globalThis, "window");
    hasMockBrowser = false;
  }
}

beforeEach(() => {
  enableMockWindow();
});

afterEach(() => {
  cleanupMockWindow();
});

test("buildLeaderboard ranks by total monthly points and masks every other participant's name", () => {
  const day1 = createEmptyPrayerLog("2026-12-01");
  day1.user_id = "sister-1";
  day1.fajr_status = "ontime";
  day1.fajr_sunnah = true; // female gets 15+5 = 20 pts
  day1.quran_recitation = true; // +2 = 22 pts

  const day1Bro = createEmptyPrayerLog("2026-12-01");
  day1Bro.user_id = "brother-1";
  day1Bro.fajr_status = "ontime";
  day1Bro.fajr_jamat = true; // 15 pts

  const day2Bro = createEmptyPrayerLog("2026-12-02");
  day2Bro.user_id = "brother-1";
  day2Bro.fajr_status = "ontime";
  day2Bro.fajr_jamat = true;
  day2Bro.fajr_sunnah = true; // 20 pts -> total 35 pts

  const resForBrother = buildLeaderboard({
    month: "2026-12",
    todayStr: "2026-12-02",
    currentUserId: "brother-1",
    profiles: [
      { id: "brother-1", full_name: "আহসান হাবিব", gender: "male" },
      { id: "sister-1", full_name: "ফাতিমা", gender: "female" },
      { id: "inactive-user", full_name: "নিষ্ক্রিয়", gender: "male" },
    ],
    monthLogs: [day1, day1Bro, day2Bro],
    streakLogs: [
      { user_id: "brother-1", log_date: "2026-12-01", fajr_status: "ontime" },
      { user_id: "brother-1", log_date: "2026-12-02", fajr_status: "ontime" },
      { user_id: "sister-1", log_date: "2026-12-01", fajr_status: "ontime" },
    ],
  });

  assert.equal(resForBrother.totalParticipants, 2);
  assert.equal(resForBrother.myRank, 1);
  assert.equal(resForBrother.topEntries[0].displayName, "আহসান হাবিব");
  assert.equal(resForBrother.topEntries[0].monthTotalPoints, 35);
  assert.equal(resForBrother.topEntries[0].isSelf, true);
  // Every other participant's name and gender must remain private
  assert.equal(resForBrother.topEntries[1].displayName, "সদস্য #২");
  assert.equal(resForBrother.topEntries[1].monthTotalPoints, 22);
  assert.equal(resForBrother.topEntries[1].isSelf, false);
  assert.equal("gender" in resForBrother.topEntries[1], false);

  // When the sister views the leaderboard, she sees her own name & rank, and the brother's name is also masked
  const resForSister = buildLeaderboard({
    month: "2026-12",
    todayStr: "2026-12-02",
    currentUserId: "sister-1",
    profiles: [
      { id: "brother-1", full_name: "আহসান হাবিব", gender: "male" },
      { id: "sister-1", full_name: "ফাতিমা", gender: "female" },
    ],
    monthLogs: [day1, day1Bro, day2Bro],
    streakLogs: [],
  });

  assert.equal(resForSister.myRank, 2);
  assert.equal(resForSister.myEntry?.displayName, "ফাতিমা");
  assert.equal(resForSister.topEntries[0].displayName, "সদস্য #১");
  assert.equal(resForSister.topEntries[0].isSelf, false);
});

test("buildLeaderboard excludes Qaza Fajr from streaks and bridges female excused days", () => {
  const logBro = createEmptyPrayerLog("2026-12-03");
  logBro.user_id = "bro-qaza";
  logBro.fajr_status = "qaza"; // 5 pts

  const logSis = createEmptyPrayerLog("2026-12-03");
  logSis.user_id = "sis-bridge";
  logSis.fajr_status = "ontime"; // 15 pts

  const res = buildLeaderboard({
    month: "2026-12",
    todayStr: "2026-12-03",
    currentUserId: "bro-qaza",
    profiles: [
      { id: "bro-qaza", full_name: "ভাই", gender: "male" },
      { id: "sis-bridge", full_name: "বোন", gender: "female" },
    ],
    monthLogs: [logBro, logSis],
    streakLogs: [
      { user_id: "bro-qaza", log_date: "2026-12-01", fajr_status: "ontime" },
      { user_id: "bro-qaza", log_date: "2026-12-02", fajr_status: "ontime" },
      { user_id: "bro-qaza", log_date: "2026-12-03", fajr_status: "qaza" },
      { user_id: "sis-bridge", log_date: "2026-12-01", fajr_status: "ontime" },
      { user_id: "sis-bridge", log_date: "2026-12-02", fajr_status: "excused" },
      { user_id: "sis-bridge", log_date: "2026-12-03", fajr_status: "ontime" },
    ],
  });

  const sisEntry = res.topEntries.find((e) => !e.isSelf);
  assert.equal(res.myEntry?.currentFajrStreak, 0);
  assert.equal(sisEntry?.currentFajrStreak, 2);
});

test("customAmals manages additions, removals, backups, and restore cleanly", () => {
  const uid = "user-123";
  assert.equal(readCustomAmals(uid).length, 0);

  assert.equal(addCustomAmal(uid, "দরূদ শরীফ ১০০ বার"), true);
  assert.equal(addCustomAmal(uid, "সদকা"), true);
  // Duplicate rejected
  assert.equal(addCustomAmal(uid, "সদকা"), false);

  const items = readCustomAmals(uid);
  assert.equal(items.length, 2);

  const backupJson = serializeCustomAmalsBackup(uid);
  removeCustomAmal(uid, items[0].id);
  assert.equal(readCustomAmals(uid).length, 1);

  const restored = restoreCustomAmalsBackup(uid, backupJson);
  assert.equal(restored, 1);
  assert.equal(readCustomAmals(uid).length, 2);

  // Conflicting or empty IDs in backup must receive fresh unique IDs
  const conflictBackup = JSON.stringify({
    version: 1,
    customAmals: [
      { id: items[1].id, titleBn: "ইস্তিগফার" },
      { id: "", titleBn: "সূরা ইখলাস" },
    ],
  });
  assert.equal(restoreCustomAmalsBackup(uid, conflictBackup), 2);
  const afterConflict = readCustomAmals(uid);
  assert.equal(afterConflict.length, 4);
  assert.equal(new Set(afterConflict.map((i) => i.id)).size, 4);
  assert.ok(afterConflict.every((i) => i.id.length > 0));
});

test("buildLeaderboard sanitizes male excused rows before scoring", () => {
  const dirtyMale = createEmptyPrayerLog("2026-12-01");
  dirtyMale.user_id = "male-1";
  dirtyMale.fajr_status = "excused";
  dirtyMale.fajr_sunnah = true;

  const res = buildLeaderboard({
    month: "2026-12",
    todayStr: "2026-12-01",
    currentUserId: "male-1",
    profiles: [{ id: "male-1", full_name: "তারেক", gender: "male" }],
    monthLogs: [dirtyMale],
    streakLogs: [{ user_id: "male-1", log_date: "2026-12-01", fajr_status: "excused" }],
  });

  assert.equal(res.myEntry?.monthTotalPoints, 0);
  assert.equal(res.myEntry?.monthLoggedDays, 0);
  assert.equal(res.myEntry?.currentFajrStreak, 0);
});
