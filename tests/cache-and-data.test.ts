import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  getCache,
  hasCache,
  invalidateCache,
  invalidatePrefix,
  setCache,
} from "@/lib/clientCache";
import { FAZR_AMAL } from "@/data/fazrAmal";
import { ADHKAR_SETS } from "@/data/adhkarSets";
import { SURAH_COLLECTION } from "@/data/surahs";
import { calculateDailyPoints, calculatePrayerScore } from "@/lib/scoring";
import { createEmptyPrayerLog, type PrayerName } from "@/types/amal";

const WAQTS: PrayerName[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];

function enableBrowser() {
  Object.defineProperty(globalThis, "window", {
    value: {},
    configurable: true,
    writable: true,
  });
}

function disableBrowser() {
  Reflect.deleteProperty(globalThis, "window");
}

beforeEach(() => {
  enableBrowser();
});

afterEach(() => {
  // Clear the module-level store before switching back to "server" mode.
  invalidatePrefix("");
  disableBrowser();
});

test("setCache/getCache round-trips data with a freshness timestamp", () => {
  const before = Date.now();
  setCache("cache:roundtrip", { value: 42 });

  const entry = getCache<{ value: number }>("cache:roundtrip");
  assert.ok(entry);
  assert.equal(entry.data.value, 42);
  assert.equal(typeof entry.updatedAt, "number");
  assert.ok(entry.updatedAt >= before && entry.updatedAt <= Date.now());
  assert.equal(hasCache("cache:roundtrip"), true);
});

test("getCache returns undefined for unknown keys and never throws", () => {
  assert.equal(getCache("cache:missing"), undefined);
  assert.equal(hasCache("cache:missing"), false);
});

test("overwriting a key replaces data and refreshes updatedAt", async () => {
  setCache("cache:overwrite", { version: 1 });
  const first = getCache<{ version: number }>("cache:overwrite");

  await new Promise((resolve) => setTimeout(resolve, 5));
  setCache("cache:overwrite", { version: 2 });
  const second = getCache<{ version: number }>("cache:overwrite");

  assert.ok(first && second);
  assert.equal(first.data.version, 1);
  assert.equal(second.data.version, 2);
  assert.ok(second.updatedAt >= first.updatedAt);

  const age = Date.now() - second.updatedAt;
  assert.ok(age >= 0 && age < 1000);
});

test("invalidateCache removes only the requested key", () => {
  setCache("cache:a", 1);
  setCache("cache:b", 2);

  invalidateCache("cache:a");

  assert.equal(getCache("cache:a"), undefined);
  assert.equal(getCache<number>("cache:b")?.data, 2);
});

test("invalidatePrefix clears matching keys but keeps other prefixes", () => {
  setCache("analytics:2026-11", { month: 11 });
  setCache("analytics:2026-12", { month: 12 });
  setCache("daily:2026-12-01", { day: 1 });
  setCache("profile", { name: "test" });

  invalidatePrefix("analytics:");

  assert.equal(getCache("analytics:2026-11"), undefined);
  assert.equal(getCache("analytics:2026-12"), undefined);
  assert.ok(getCache("daily:2026-12-01"));
  assert.ok(getCache("profile"));
});

test("invalidatePrefix('') clears the whole cache", () => {
  setCache("x:1", 1);
  setCache("y:2", 2);

  invalidatePrefix("");

  assert.equal(getCache("x:1"), undefined);
  assert.equal(getCache("y:2"), undefined);
});

test("cache is a no-op during server rendering (no window)", () => {
  disableBrowser();

  setCache("cache:ssr", { value: 1 });

  assert.equal(getCache("cache:ssr"), undefined);
  assert.equal(hasCache("cache:ssr"), false);
  invalidateCache("cache:ssr");
  invalidatePrefix("cache:");

  enableBrowser();
  assert.equal(getCache("cache:ssr"), undefined);
});

test("every adhkar item has all required Bangla/Arabic content", () => {
  assert.ok(FAZR_AMAL.length >= 4);

  const ids = new Set<string>();

  for (const item of FAZR_AMAL) {
    for (const field of [
      "id",
      "titleBn",
      "shortBn",
      "summaryBn",
      "arabic",
      "pronunciationBn",
      "translationBn",
      "sourceBn",
    ] as const) {
      assert.equal(
        typeof item[field],
        "string",
        `${item.id || "unknown"} is missing ${field}`
      );
      assert.ok(item[field].trim().length > 0, `${item.id} has empty ${field}`);
    }

    assert.match(item.arabic, /[\u0600-\u06FF]/, `${item.id} has no Arabic`);
    assert.ok(!ids.has(item.id), `duplicate adhkar id: ${item.id}`);
    ids.add(item.id);
  }
});

test("the adhkar collection covers the requested four amals", () => {
  assert.deepEqual(
    FAZR_AMAL.map((item) => item.id),
    ["ayatul-kursi", "three-quls", "sayyidul-istighfar", "morning-tawheed-rizq"]
  );

  const threeQuls = FAZR_AMAL.find((item) => item.id === "three-quls");
  assert.ok(threeQuls?.repeatBn?.includes("৩"));
});

test("excused (ওজর) waqts score 15 for Fajr and 3 each for other waqts (27/45 = 60%)", () => {
  const log = createEmptyPrayerLog("2026-12-01");
  for (const waqt of WAQTS) log[`${waqt}_status`] = "excused";
  assert.equal(calculateDailyPoints(log, "female"), 27);
  assert.equal(calculatePrayerScore(log, "female"), 60);

  const single = createEmptyPrayerLog("2026-12-01");
  single.fajr_status = "excused";
  assert.equal(calculateDailyPoints(single, "female"), 15);
  assert.equal(calculatePrayerScore(single, "female"), 33);
});

test("pending waqt ignores sunnah and jamat bonuses", () => {
  const log = createEmptyPrayerLog("2026-12-01");
  log.fajr_status = "pending";
  log.fajr_sunnah = true;
  log.fajr_jamat = true;
  assert.equal(calculateDailyPoints(log), 0);
  assert.equal(calculatePrayerScore(log), 0);
});

test("qaza Fajr scores 5 fard points + 5 sunnah bonus (10/45 = 22%)", () => {
  const plain = createEmptyPrayerLog("2026-12-01");
  plain.fajr_status = "qaza";
  assert.equal(calculateDailyPoints(plain, "male"), 5);

  const withExtras = createEmptyPrayerLog("2026-12-01");
  withExtras.fajr_status = "qaza";
  withExtras.fajr_sunnah = true;
  withExtras.fajr_jamat = true;
  assert.equal(calculateDailyPoints(withExtras, "male"), 10);
  assert.equal(calculatePrayerScore(withExtras, "male"), 22);
});

test("SURAH_COLLECTION contains complete verified ayahs for Yasin, Waqiah, and Mulk", () => {
  assert.equal(SURAH_COLLECTION.yasin.ayahs.length, 83);
  assert.equal(SURAH_COLLECTION.waqiah.ayahs.length, 96);
  assert.equal(SURAH_COLLECTION.mulk.ayahs.length, 30);

  for (const key of ["yasin", "waqiah", "mulk"] as const) {
    const surah = SURAH_COLLECTION[key];
    assert.equal(surah.ayahs.length, surah.totalAyahs);
    for (const ayah of surah.ayahs) {
      assert.match(ayah.arabic, /[\u0600-\u06FF]/);
      assert.ok(ayah.bangla.trim().length > 0);
    }
  }
});

test("ADHKAR_SETS covers fajr, maghrib, and morningEvening collections", () => {
  for (const key of ["fajr", "maghrib", "morningEvening"] as const) {
    const set = ADHKAR_SETS[key];
    assert.ok(set.items.length >= 4);
    for (const item of set.items) {
      assert.match(item.arabic, /[\u0600-\u06FF]/);
      assert.ok(item.pronunciationBn.trim().length > 0);
      assert.ok(item.translationBn.trim().length > 0);
      assert.ok(item.sourceBn.trim().length > 0);
    }
  }
});
