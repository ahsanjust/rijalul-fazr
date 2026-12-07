import test from "node:test";
import assert from "node:assert/strict";
import { computeWeeklyReport } from "@/lib/weeklyReport";
import type { AnalyticsDayDetail } from "@/app/api/analytics/route";
import {
  calculateDailyPoints,
  calculateExtraAmalsPoints,
  calculatePrayerScore,
  calculateSalahPoints,
  calculateWaqtPoints,
  clampValidMonth,
  computeFajrStreakStats,
  countCompletedWaqts,
  formatBanglaDateHeader,
  formatBanglaHijriDate,
  getAllowedMonthRange,
  getHeatmapClassByCount,
  getSevenDayStrip,
  getWaqtMaxPoints,
  hasAnyNaflDone,
  isDayLogged,
  isValidCalendarDate,
  normalizeNaflDetails,
  normalizePrayerLog,
  pointsToPercent,
  shiftMonthString,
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

test("46-point scoring rubric matches Rijalul-Fazr campaign rules (including Isha Witr +1)", () => {
  const empty = createEmptyPrayerLog("2026-12-01");
  assert.equal(calculateDailyPoints(empty, "male"), 0);
  assert.equal(calculatePrayerScore(empty, "male"), 0);
  assert.equal(getWaqtMaxPoints("fajr"), 20);
  assert.equal(getWaqtMaxPoints("dhuhr"), 5);
  assert.equal(getWaqtMaxPoints("isha"), 6);

  // Fajr alone (male): ontime solo = 10, +jamat = 15, +sunnah = 20
  const fajrSolo = createEmptyPrayerLog("2026-12-01");
  fajrSolo.fajr_status = "ontime";
  assert.equal(calculateWaqtPoints("fajr", fajrSolo, "male"), 10);

  fajrSolo.fajr_jamat = true;
  assert.equal(calculateWaqtPoints("fajr", fajrSolo, "male"), 15);

  fajrSolo.fajr_sunnah = true;
  assert.equal(calculateWaqtPoints("fajr", fajrSolo, "male"), 20);

  // Remaining 4 waqts (male): ontime solo = 2, +jamat = 3, +sunnah = 5 each (20) + Isha Witr (1) = 41
  const allSalah = createEmptyPrayerLog("2026-12-01");
  for (const key of ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const) {
    allSalah[`${key}_status`] = "ontime";
    allSalah[`${key}_sunnah`] = true;
    allSalah[`${key}_jamat`] = true;
  }
  assert.equal(calculateSalahPoints(allSalah, "male"), 40);
  allSalah.witr_done = true;
  assert.equal(calculateWaqtPoints("isha", allSalah, "male"), 6);
  assert.equal(calculateSalahPoints(allSalah, "male"), 41);
  assert.equal(calculateDailyPoints(allSalah, "male"), 41);

  // Extra amals: Quran (2) + Hadith (2) + Nafl (1) = 5 -> Grand total = 46 (100%)
  allSalah.quran_recitation = true;
  allSalah.hadith_reading = true;
  assert.equal(calculateExtraAmalsPoints(allSalah), 4);
  assert.equal(calculateDailyPoints(allSalah, "male"), 45);

  allSalah.nafl_prayer = true;
  assert.equal(calculateExtraAmalsPoints(allSalah), 5);
  assert.equal(calculateDailyPoints(allSalah, "male"), 46);
  assert.equal(pointsToPercent(46), 100);
  assert.equal(calculatePrayerScore(allSalah, "male"), 100);

  // Female members earn full ontime fard points without jamat toggle (+ Witr in Isha)
  const femaleDay = createEmptyPrayerLog("2026-12-01");
  for (const key of ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const) {
    femaleDay[`${key}_status`] = "ontime";
    femaleDay[`${key}_sunnah`] = true;
  }
  femaleDay.witr_done = true;
  femaleDay.quran_recitation = true;
  femaleDay.hadith_reading = true;
  femaleDay.nafl_prayer = true;
  assert.equal(calculateWaqtPoints("fajr", femaleDay, "female"), 20);
  assert.equal(calculateWaqtPoints("dhuhr", femaleDay, "female"), 5);
  assert.equal(calculateWaqtPoints("isha", femaleDay, "female"), 6);
  assert.equal(calculateDailyPoints(femaleDay, "female"), 46);

  // Legacy "late" maps to on-time solo; Qaza keeps Qaza points
  const late = createEmptyPrayerLog("2026-12-01");
  late.fajr_status = "late";
  late.dhuhr_status = "late";
  assert.equal(calculateWaqtPoints("fajr", late, "male"), 10);
  assert.equal(calculateWaqtPoints("dhuhr", late, "male"), 2);

  const qaza = createEmptyPrayerLog("2026-12-01");
  qaza.fajr_status = "qaza";
  qaza.isha_status = "qaza";
  assert.equal(calculateWaqtPoints("fajr", qaza, "male"), 5);
  assert.equal(calculateWaqtPoints("isha", qaza, "male"), 1);

  // Excused (female Shariah excuse) preserves full fard points (15 for Fajr, 3 for others) and clears Witr
  const excused = createEmptyPrayerLog("2026-12-01");
  excused.fajr_status = "excused";
  excused.dhuhr_status = "excused";
  excused.isha_status = "excused";
  excused.witr_done = true;
  assert.equal(calculateWaqtPoints("fajr", excused, "female"), 15);
  assert.equal(calculateWaqtPoints("dhuhr", excused, "female"), 3);
  assert.equal(calculateWaqtPoints("isha", excused, "female"), 3);

  // Sunnah/jamat toggles do not earn points when the waqt is pending
  const pendingExtras = createEmptyPrayerLog("2026-12-01");
  pendingExtras.fajr_sunnah = true;
  pendingExtras.fajr_jamat = true;
  assert.equal(calculateDailyPoints(pendingExtras, "male"), 0);
});

test("isDayLogged and normalizePrayerLog handle extra amals and legacy rows", () => {
  const onlyExtra = createEmptyPrayerLog("2026-12-01");
  assert.equal(isDayLogged(onlyExtra), false);

  onlyExtra.quran_recitation = true;
  assert.equal(isDayLogged(onlyExtra), true);
  assert.equal(calculateDailyPoints(onlyExtra), 2);

  const hydrated = normalizePrayerLog(
    {
      log_date: "2026-12-01",
      fajr_status: "ontime",
      fajr_jamat: true,
      witr_done: true,
      nafl_details: { tahajjud: true, unknown_key: true } as never,
    },
    "2026-12-01",
    "male"
  );
  assert.equal(hydrated.quran_recitation, false);
  assert.equal(hydrated.hadith_reading, false);
  assert.equal(hydrated.nafl_prayer, true);
  assert.deepEqual(hydrated.nafl_details, { tahajjud: true });
  assert.equal(hydrated.witr_done, true);
  assert.equal(hydrated.daily_points, 17);
  assert.equal(hydrated.daily_score, 37);

  // Witr alone marks a day as logged and earns 1 point
  const witrOnly = createEmptyPrayerLog("2026-12-01");
  witrOnly.witr_done = true;
  assert.equal(isDayLogged(witrOnly), true);
  assert.equal(calculateDailyPoints(witrOnly, "male"), 1);

  // normalizeNaflDetails ignores non-object payloads & filters non-whitelisted keys
  assert.deepEqual(normalizeNaflDetails(null), {});
  assert.deepEqual(normalizeNaflDetails(["tahajjud"]), {});
  assert.equal(hasAnyNaflDone(hydrated), true);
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

test("month range helpers block future months and limit history to 3 months back", () => {
  assert.equal(shiftMonthString("2026-12", -3), "2026-09");
  assert.equal(shiftMonthString("2026-02", -3), "2025-11");
  assert.equal(shiftMonthString("2026-12", 1), "2027-01");

  const range = getAllowedMonthRange("2026-12");
  assert.deepEqual(range, { minMonth: "2026-09", maxMonth: "2026-12" });

  // Future months clamp to currentMonth
  assert.equal(clampValidMonth("2027-01", "2026-12"), "2026-12");
  assert.equal(clampValidMonth("2029-05", "2026-12"), "2026-12");

  // Months older than 3 months clamp to minMonth
  assert.equal(clampValidMonth("2026-08", "2026-12"), "2026-09");
  assert.equal(clampValidMonth("2024-01", "2026-12"), "2026-09");

  // Allowed months and invalid strings work safely
  assert.equal(clampValidMonth("2026-10", "2026-12"), "2026-10");
  assert.equal(clampValidMonth("2026-12", "2026-12"), "2026-12");
  assert.equal(clampValidMonth("invalid", "2026-12"), "2026-12");
  assert.equal(clampValidMonth(null, "2026-12"), "2026-12");
});

test("computeWeeklyReport compares last 7 days against previous 7 days", () => {
  const days = Array.from({ length: 14 }, (_, idx) => {
    const dayNum = String(idx + 1).padStart(2, "0");
    const isSecondWeek = idx >= 7;
    return {
      date: `2026-12-${dayNum}`,
      completedCount: isSecondWeek ? 5 : 3,
      points: isSecondWeek ? 40 : 20,
      score: isSecondWeek ? 89 : 44,
      fajrDone: isSecondWeek,
    };
  });

  const dayDetails: Record<string, AnalyticsDayDetail> = {};
  for (const d of days) {
    const isSecondWeek = d.date >= "2026-12-08";
    dayDetails[d.date] = {
      date: d.date,
      points: d.points,
      score: d.score,
      completedCount: d.completedCount,
      statuses: {
        fajr: isSecondWeek ? "ontime" : "pending",
        dhuhr: "ontime",
        asr: "ontime",
        maghrib: isSecondWeek ? "ontime" : "pending",
        isha: isSecondWeek ? "ontime" : "ontime",
      },
      extras: {
        quran_recitation: false,
        hadith_reading: false,
        nafl_prayer: false,
      },
    };
  }

  const report = computeWeeklyReport(days, dayDetails, "2026-12-14");
  assert.ok(report);
  assert.equal(report.current.fajrDays, 7);
  assert.equal(report.current.fullDays, 7);
  assert.equal(report.current.avgPoints, 40);
  assert.equal(report.previous.fajrDays, 0);
  assert.equal(report.hasPreviousComparison, true);
  assert.equal(report.fajrDelta, 7);
  assert.equal(report.avgPointsDelta, 20);
});

test("computeFajrStreakStats excludes Qaza from Fajr streak while pausing on female excused days", () => {
  // 3 days ontime, then Qaza today -> current streak breaks at 0, best is 3
  const maleQazaToday = new Map<string, "ontime" | "qaza">([
    ["2026-12-01", "ontime"],
    ["2026-12-02", "ontime"],
    ["2026-12-03", "ontime"],
    ["2026-12-04", "qaza"],
  ]);
  assert.deepEqual(
    computeFajrStreakStats({
      todayStr: "2026-12-04",
      gender: "male",
      statusByDate: maleQazaToday,
      lookbackDays: 10,
    }),
    { currentFajrStreak: 0, bestFajrStreak: 3 }
  );

  // If today is still pending (unlogged), yesterday's on-time streak remains active
  const malePendingToday = new Map<string, "ontime" | "qaza">([
    ["2026-12-01", "qaza"],
    ["2026-12-02", "ontime"],
    ["2026-12-03", "ontime"],
  ]);
  assert.deepEqual(
    computeFajrStreakStats({
      todayStr: "2026-12-04",
      gender: "male",
      statusByDate: malePendingToday,
      lookbackDays: 10,
    }),
    { currentFajrStreak: 2, bestFajrStreak: 2 }
  );

  // Female Shariah-excused (ওজর) days bridge without breaking or incrementing streak
  const femaleBridged = new Map<string, "ontime" | "qaza" | "excused">([
    ["2026-12-01", "ontime"],
    ["2026-12-02", "ontime"],
    ["2026-12-03", "excused"],
    ["2026-12-04", "excused"],
    ["2026-12-05", "ontime"],
  ]);
  assert.deepEqual(
    computeFajrStreakStats({
      todayStr: "2026-12-05",
      gender: "female",
      statusByDate: femaleBridged,
      lookbackDays: 10,
    }),
    { currentFajrStreak: 3, bestFajrStreak: 3 }
  );

  // Female with only excused days and no on-time Fajr has 0 streak
  const femaleOnlyExcused = new Map<string, "excused">([
    ["2026-12-04", "excused"],
    ["2026-12-05", "excused"],
  ]);
  assert.deepEqual(
    computeFajrStreakStats({
      todayStr: "2026-12-05",
      gender: "female",
      statusByDate: femaleOnlyExcused,
      lookbackDays: 10,
    }),
    { currentFajrStreak: 0, bestFajrStreak: 0 }
  );
});

test("normalizePrayerLog migrates legacy late to ontime and restricts excused to female", () => {
  const maleNormalized = normalizePrayerLog(
    {
      fajr_status: "late",
      fajr_jamat: true,
      dhuhr_status: "excused",
      dhuhr_sunnah: true,
    },
    "2026-12-05",
    "male"
  );
  assert.equal(maleNormalized.fajr_status, "ontime");
  assert.equal(maleNormalized.fajr_jamat, false);
  assert.equal(maleNormalized.dhuhr_status, "pending");
  assert.equal(maleNormalized.dhuhr_sunnah, false);

  const femaleNormalized = normalizePrayerLog(
    {
      fajr_status: "excused",
      fajr_sunnah: true,
      fajr_jamat: true,
    },
    "2026-12-05",
    "female"
  );
  assert.equal(femaleNormalized.fajr_status, "excused");
  assert.equal(femaleNormalized.fajr_sunnah, false);
  assert.equal(femaleNormalized.fajr_jamat, false);
  assert.equal(femaleNormalized.daily_points, 15);
});

test("scoring invariants block male excused points, excused sunnah bonus, and invalid calendar dates", () => {
  const maleExcused = normalizePrayerLog(
    { fajr_status: "excused", fajr_sunnah: true },
    "2026-12-05",
    "male"
  );
  assert.equal(maleExcused.fajr_status, "pending");
  assert.equal(maleExcused.daily_points, 0);

  const femaleExcusedWithSunnah = createEmptyPrayerLog("2026-12-05");
  femaleExcusedWithSunnah.fajr_status = "excused";
  femaleExcusedWithSunnah.fajr_sunnah = true;
  assert.equal(calculateWaqtPoints("fajr", femaleExcusedWithSunnah, "female"), 15);

  const femaleJamat = normalizePrayerLog(
    { fajr_status: "ontime", fajr_jamat: true },
    "2026-12-05",
    "female"
  );
  assert.equal(femaleJamat.fajr_jamat, false);

  assert.equal(isValidCalendarDate("2026-12-07"), true);
  assert.equal(isValidCalendarDate("2026-02-30"), false);
  assert.equal(isValidCalendarDate("2026-04-31"), false);
});

test("computeWeeklyReport excludes Qaza Fajr from fajrDays and avoids partial-week comparison", () => {
  const days = Array.from({ length: 10 }, (_, idx) => {
    const dayNum = String(idx + 1).padStart(2, "0");
    return {
      date: `2026-12-${dayNum}`,
      completedCount: idx >= 3 ? 1 : 0,
      points: idx >= 3 ? 5 : 0,
      score: idx >= 3 ? 11 : 0,
      fajrDone: false,
    };
  });
  const dayDetails: Record<string, AnalyticsDayDetail> = {};
  for (const d of days) {
    dayDetails[d.date] = {
      date: d.date,
      points: d.points,
      score: d.score,
      completedCount: d.completedCount,
      statuses: {
        fajr: d.points > 0 ? "qaza" : "pending",
        dhuhr: "pending",
        asr: "pending",
        maghrib: "pending",
        isha: "pending",
      },
      extras: { quran_recitation: false, hadith_reading: false, nafl_prayer: false },
    };
  }
  const report = computeWeeklyReport(days, dayDetails, "2026-12-10");
  assert.ok(report);
  assert.equal(report.current.fajrDays, 0);
  assert.equal(report.current.avgPoints, 5);
  assert.equal(report.hasPreviousComparison, false);
});
