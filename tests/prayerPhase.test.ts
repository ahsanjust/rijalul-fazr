import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateJashorePrayerTimes } from "@/lib/prayerTimes";
import {
  formatCountdown,
  getDayTimeline,
  getPhase,
  type PhaseKey,
} from "@/lib/prayerPhase";
import { layoutDayArc, ARC, NODE_ORDER } from "@/lib/dayArcLayout";
import {
  getQuickLogPatch,
  getWaqtLogState,
  getWaqtPointValues,
} from "@/lib/todayPoints";
import { calculateWaqtPoints, normalizePrayerLog } from "@/lib/scoring";

const DATE = "2026-12-06";
const schedule = calculateJashorePrayerTimes(DATE);

/** Build a Date for a Dhaka second-of-day on DATE (Dhaka is UTC+6, no DST). */
function at(secOfDay: number): Date {
  return new Date(Date.UTC(2026, 11, 6) + (secOfDay - 6 * 3600) * 1000);
}
const phaseAt = (sec: number): PhaseKey => getPhase(at(sec), schedule).phase;

test("every boundary: the phase starts at its boundary instant", () => {
  const s = (m: number) => m * 60;
  assert.equal(phaseAt(s(schedule.fajr) - 1), "isha");
  assert.equal(phaseAt(s(schedule.fajr)), "fajr");
  assert.equal(phaseAt(s(schedule.sunrise) - 1), "fajr");
  assert.equal(phaseAt(s(schedule.sunrise)), "duha");
  assert.equal(phaseAt(s(schedule.dhuhr) - 1), "duha");
  assert.equal(phaseAt(s(schedule.dhuhr)), "dhuhr");
  assert.equal(phaseAt(s(schedule.asr) - 1), "dhuhr");
  assert.equal(phaseAt(s(schedule.asr)), "asr");
  assert.equal(phaseAt(s(schedule.maghrib) - 1), "asr");
  assert.equal(phaseAt(s(schedule.maghrib)), "maghrib");
  assert.equal(phaseAt(s(schedule.isha) - 1), "maghrib");
  assert.equal(phaseAt(s(schedule.isha)), "isha");
});

test("isha after midnight stays isha and counts down to today's Fajr", () => {
  const p = getPhase(at(30 * 60), schedule); // 00:30
  assert.equal(p.phase, "isha");
  assert.equal(p.prayer, "isha");
  assert.equal(p.nextPrayer, "fajr");
  assert.equal(p.secondsRemaining, schedule.fajr * 60 - 30 * 60);
  assert.ok(p.dayFraction > 0.75 && p.dayFraction < 1);
});

test("isha before midnight counts down to tomorrow's Fajr", () => {
  const sec = 23 * 3600;
  const p = getPhase(at(sec), schedule, { nextFajrMinutes: schedule.fajr + 1 });
  assert.equal(p.secondsRemaining, schedule.fajr * 60 + 60 + 86400 - sec);
});

test("duha has no current waqt and counts down to Dhuhr", () => {
  const p = getPhase(at(schedule.sunrise * 60 + 600), schedule);
  assert.equal(p.phase, "duha");
  assert.equal(p.prayer, null);
  assert.equal(p.nextPrayer, "dhuhr");
  assert.equal(p.secondsRemaining, schedule.dhuhr * 60 - (schedule.sunrise * 60 + 600));
});

test("celestial: sun until Maghrib, crescent from Maghrib to Fajr", () => {
  assert.equal(getPhase(at(schedule.asr * 60 + 1), schedule).celestial, "sun");
  assert.equal(getPhase(at(schedule.maghrib * 60), schedule).celestial, "moon");
  assert.equal(getPhase(at(60), schedule).celestial, "moon");
});

test("countdown formats", () => {
  assert.equal(formatCountdown(3 * 3600 + 15 * 60).fullBn, "৩ ঘণ্টা ১৫ মিনিট বাকি");
  assert.equal(formatCountdown(3600).fullBn, "১ ঘণ্টা বাকি");
  assert.equal(formatCountdown(15 * 60 + 22).fullBn, "১৫:২২ বাকি");
  assert.equal(formatCountdown(9 * 60 + 5).durationBn, "০৯:০৫");
  assert.equal(formatCountdown(3599).mode, "ms");
  assert.equal(formatCountdown(7200, "যোহর শুরু হতে").fullBn, "যোহর শুরু হতে ২ ঘণ্টা বাকি");
});

test("scoring match: male chips", () => {
  const fajr = getWaqtPointValues("fajr", "male");
  assert.equal(fajr.fard.ontime, 10);
  assert.equal(fajr.jamatBonus, 5);
  assert.equal(fajr.sunnah, 5);
  assert.equal(fajr.max, 20);
  assert.deepEqual([fajr.fard.late, fajr.fard.qaza, fajr.fard.excused], [10, 5, 15]);

  const dhuhr = getWaqtPointValues("dhuhr", "male");
  assert.equal(dhuhr.fard.ontime, 2);
  assert.equal(dhuhr.jamatBonus, 1);
  assert.equal(dhuhr.sunnah, 2);
  assert.equal(dhuhr.max, 5);
  assert.deepEqual([dhuhr.fard.late, dhuhr.fard.qaza, dhuhr.fard.excused], [2, 1, 3]);
});

test("scoring match: female has no jamat chip, on-time fard is 15 / 3, Isha includes Witr +1", () => {
  const fajr = getWaqtPointValues("fajr", "female");
  assert.equal(fajr.hasJamatChip, false);
  assert.equal(fajr.hasWitrChip, false);
  assert.equal(fajr.jamatBonus, 0);
  assert.equal(fajr.fard.ontime, 15);
  assert.equal(fajr.max, 20);
  const isha = getWaqtPointValues("isha", "female");
  assert.equal(isha.hasWitrChip, true);
  assert.equal(isha.witr, 1);
  assert.equal(isha.fard.ontime, 3);
  assert.equal(isha.max, 6);
  const maleIsha = getWaqtPointValues("isha", "male");
  assert.equal(maleIsha.hasWitrChip, true);
  assert.equal(maleIsha.witr, 1);
  assert.equal(maleIsha.max, 6);
});

test("quick log patch earns exactly the waqt max", () => {
  for (const gender of ["male", "female"] as const) {
    for (const prayer of NODE_ORDER) {
      const log = { ...getQuickLogPatch(prayer, gender) };
      assert.equal(
        calculateWaqtPoints(prayer, log, gender),
        getWaqtPointValues(prayer, gender).max
      );
      const normalized = normalizePrayerLog({ ...log, log_date: DATE }, DATE, gender);
      assert.equal(getWaqtLogState(normalized, prayer, gender), "full");
    }
  }
});

test("log state: none / partial / full", () => {
  const empty = normalizePrayerLog({}, DATE, "male");
  assert.equal(getWaqtLogState(empty, "fajr", "male"), "none");
  const solo = normalizePrayerLog({ fajr_status: "ontime" }, DATE, "male");
  assert.equal(getWaqtLogState(solo, "fajr", "male"), "partial");
  const female = normalizePrayerLog({ fajr_status: "ontime", fajr_sunnah: true }, DATE, "female");
  assert.equal(getWaqtLogState(female, "fajr", "female"), "full");
  const excusedFemale = normalizePrayerLog({ asr_status: "excused" }, DATE, "female");
  assert.equal(getWaqtLogState(excusedFemale, "asr", "female"), "full");
  const excusedMale = normalizePrayerLog({ asr_status: "excused" }, DATE, "male");
  assert.equal(getWaqtLogState(excusedMale, "asr", "male"), "none");

  // Isha Witr state transitions: Witr alone is partial, Fard+Sunnah without Witr is partial, all is full
  const witrOnly = normalizePrayerLog({ witr_done: true }, DATE, "male");
  assert.equal(getWaqtLogState(witrOnly, "isha", "male"), "partial");
  const ishaNoWitr = normalizePrayerLog(
    { isha_status: "ontime", isha_jamat: true, isha_sunnah: true },
    DATE,
    "male"
  );
  assert.equal(getWaqtLogState(ishaNoWitr, "isha", "male"), "partial");
  const ishaWithWitr = normalizePrayerLog(
    { isha_status: "ontime", isha_jamat: true, isha_sunnah: true, witr_done: true },
    DATE,
    "male"
  );
  assert.equal(getWaqtLogState(ishaWithWitr, "isha", "male"), "full");
});

test("DayArc layout: nodes ordered, >= minGap apart, inside the viewBox", () => {
  const timeline = getDayTimeline(schedule);
  const layout = layoutDayArc(timeline);
  const xs = NODE_ORDER.map((k) => layout.nodes[k].x);
  for (let i = 1; i < xs.length; i += 1) {
    assert.ok(xs[i] - xs[i - 1] >= ARC.minGap - 1e-6, `gap ${i}: ${xs[i] - xs[i - 1]}`);
  }
  assert.ok(xs[0] >= ARC.padX - 1e-6);
  assert.ok(xs[4] <= ARC.width - ARC.padX + 1e-6);
  assert.ok(layout.xOf(1) <= ARC.width);
  for (let f = 0; f <= 1; f += 0.05) {
    const y = layout.yOf(f);
    assert.ok(y >= ARC.horizon - ARC.sunAmp - 1e-6 && y <= ARC.horizon + ARC.moonDepth + 1e-6);
  }
});
