import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateJashorePrayerTimes,
  formatMinutesRemainingBn,
  formatMinutesToBangla,
  getActivePrayerInfo,
} from "@/lib/prayerTimes";

test("calculateJashorePrayerTimes produces ordered winter schedule for JUST", () => {
  const dec = calculateJashorePrayerTimes("2026-12-01");
  assert.ok(dec.fajr < dec.sunrise);
  assert.ok(dec.sunrise < dec.dhuhr);
  assert.ok(dec.dhuhr < dec.asr);
  assert.ok(dec.asr < dec.maghrib);
  assert.ok(dec.maghrib < dec.isha);

  // Reasonable winter bounds for Jashore (UTC+6)
  assert.ok(dec.fajr >= 295 && dec.fajr <= 325, `Unexpected dec fajr ${dec.fajr}`);
  assert.ok(
    dec.maghrib >= 1025 && dec.maghrib <= 1055,
    `Unexpected dec maghrib ${dec.maghrib}`
  );
});

test("calculateJashorePrayerTimes produces earlier Fajr and later Maghrib in June", () => {
  const dec = calculateJashorePrayerTimes("2026-12-01");
  const jun = calculateJashorePrayerTimes("2026-06-21");
  assert.ok(jun.fajr < dec.fajr);
  assert.ok(jun.maghrib > dec.maghrib);
});

test("formatMinutesToBangla and formatMinutesRemainingBn format Bangla output cleanly", () => {
  assert.equal(formatMinutesToBangla(5 * 60 + 8), "৫:০৮");
  assert.equal(formatMinutesToBangla(17 * 60 + 16), "৫:১৬");
  assert.equal(formatMinutesRemainingBn(135), "২ ঘণ্টা ১৫ মি.");
  assert.equal(formatMinutesRemainingBn(42), "৪২ মিনিট");
});

test("getActivePrayerInfo identifies current and upcoming waqt across the day", () => {
  // 20:30 Asia/Dhaka = 14:30 UTC -> Isha active, Fajr next
  const ishaTime = new Date("2026-12-01T14:30:00Z");
  const info = getActivePrayerInfo(ishaTime);
  assert.equal(info.currentKey, "isha");
  assert.equal(info.nextKey, "fajr");
  assert.ok(info.minutesRemaining > 0 && info.minutesRemaining < 1000);
});
