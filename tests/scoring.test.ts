import test from "node:test";
import assert from "node:assert/strict";
import {
  calculatePrayerScore,
  countCompletedWaqts,
  formatBanglaDateHeader,
  formatBanglaHijriDate,
  getHeatmapClassByCount,
  getSevenDayStrip,
  toBanglaNumber,
} from "@/lib/scoring";
import { createEmptyPrayerLog } from "@/types/amal";

const BANGLA_DIGIT = /[\u09E6-\u09EF]/;

test("toBanglaNumber converts ASCII digits to Bangla numerals", () => {
  assert.equal(toBanglaNumber(2026), "২০২৬");
  assert.equal(toBanglaNumber(0), "০");
  assert.equal(toBanglaNumber("12/40"), "১২/৪০");
  assert.equal(toBanglaNumber("0123456789"), "০১২৩৪৫৬৭৮৯");
  assert.equal(toBanglaNumber("abc"), "abc");
});

test("countCompletedWaqts counts every non-pending waqt", () => {
  const log = createEmptyPrayerLog("2026-12-01");
  assert.equal(countCompletedWaqts(log), 0);

  log.fajr_status = "ontime";
  log.dhuhr_status = "late";
  assert.equal(countCompletedWaqts(log), 2);

  log.asr_status = "excused";
  log.maghrib_status = "qaza";
  log.isha_status = "pending";
  assert.equal(countCompletedWaqts(log), 4);

  log.isha_status = "ontime";
  assert.equal(countCompletedWaqts(log), 5);
});

test("calculatePrayerScore sums fard points and bonuses, capped at 100", () => {
  const empty = createEmptyPrayerLog("2026-12-01");
  assert.equal(calculatePrayerScore(empty), 0);

  const allOntime = createEmptyPrayerLog("2026-12-01");
  for (const key of ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const) {
    allOntime[`${key}_status`] = "ontime";
  }
  assert.equal(calculatePrayerScore(allOntime), 70);

  const perfect = createEmptyPrayerLog("2026-12-01");
  for (const key of ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const) {
    perfect[`${key}_status`] = "ontime";
    perfect[`${key}_sunnah`] = true;
    perfect[`${key}_jamat`] = true;
  }
  assert.equal(calculatePrayerScore(perfect), 100);

  const qaza = createEmptyPrayerLog("2026-12-01");
  qaza.fajr_status = "qaza";
  assert.equal(calculatePrayerScore(qaza), 5);

  const excused = createEmptyPrayerLog("2026-12-01");
  excused.fajr_status = "excused";
  assert.equal(calculatePrayerScore(excused), 12);

  // Sunnah/jamat bonuses only apply when the waqt is actually prayed.
  const pendingExtras = createEmptyPrayerLog("2026-12-01");
  pendingExtras.fajr_sunnah = true;
  pendingExtras.fajr_jamat = true;
  assert.equal(calculatePrayerScore(pendingExtras), 0);
});

test("formatBanglaDateHeader formats Bangla weekday, date and today flag", () => {
  const header = formatBanglaDateHeader("2026-12-01", "2026-12-01");
  assert.equal(header.weekdayBn, "মঙ্গলবার");
  assert.equal(header.dateBn, "১ ডিসেম্বর ২০২৬");
  assert.equal(header.isToday, true);

  const other = formatBanglaDateHeader("2026-12-01", "2026-12-02");
  assert.equal(other.isToday, false);

  const invalid = formatBanglaDateHeader("not-a-date", "2026-12-02");
  assert.deepEqual(invalid, { weekdayBn: "", dateBn: "", isToday: false });
});

test("formatBanglaHijriDate returns a Bangla Hijri label and fails safe", () => {
  const hijri = formatBanglaHijriDate("2026-12-01");
  assert.match(hijri, BANGLA_DIGIT);
  assert.ok(hijri.endsWith("হি."));
  assert.equal(formatBanglaHijriDate(""), "");
  assert.equal(formatBanglaHijriDate("2026-12"), "");
  assert.equal(formatBanglaHijriDate("not-a-date"), "");
});

test("getSevenDayStrip returns 7 consecutive days ending on the given date", () => {
  const strip = getSevenDayStrip("2026-12-01");
  assert.equal(strip.length, 7);
  assert.equal(strip[0].date, "2026-11-25");
  assert.equal(strip[6].date, "2026-12-01");
  assert.equal(strip[6].dayNumBn, "১");
  assert.match(strip[0].dayNumBn, BANGLA_DIGIT);
  assert.equal(new Set(strip.map((day) => day.date)).size, 7);

  // Year rollover
  const newYear = getSevenDayStrip("2026-01-03");
  assert.equal(newYear[0].date, "2025-12-28");
  assert.equal(newYear[6].date, "2026-01-03");
});

test("getHeatmapClassByCount maps completion counts to colour classes", () => {
  assert.match(getHeatmapClassByCount(0), /bg-stone-100/);
  assert.match(getHeatmapClassByCount(-1), /bg-stone-100/);
  assert.match(getHeatmapClassByCount(1), /bg-emerald-100/);
  assert.match(getHeatmapClassByCount(2), /bg-emerald-200/);
  assert.match(getHeatmapClassByCount(3), /bg-emerald-300/);
  assert.match(getHeatmapClassByCount(4), /bg-emerald-500/);
  assert.match(getHeatmapClassByCount(5), /bg-emerald-700/);
  assert.match(getHeatmapClassByCount(9), /bg-emerald-700/);
});
