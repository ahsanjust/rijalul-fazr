import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateJashorePrayerTimes,
  formatCountdownHmsBn,
  formatMinutesRemainingBn,
  formatMinutesToBangla,
  formatSecondsClockBangla,
  getActivePrayerInfo,
  getAmalDateString,
  isAmalDateEditable,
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

test("formatMinutesToBangla, formatCountdownHmsBn, and formatSecondsClockBangla format Bangla clocks cleanly", () => {
  assert.equal(formatMinutesToBangla(5 * 60 + 8), "৫:০৮");
  assert.equal(formatMinutesToBangla(17 * 60 + 16), "৫:১৬");
  assert.equal(formatMinutesRemainingBn(135), "২ ঘণ্টা ১৫ মি.");
  assert.equal(formatMinutesRemainingBn(42), "৪২ মিনিট");
  assert.equal(formatCountdownHmsBn(3665), "০১:০১:০৫");
  assert.equal(formatSecondsClockBangla(20 * 3600 + 55 * 60 + 12), "৮:৫৫:১২ রাত");
  assert.equal(formatSecondsClockBangla(5 * 3600 + 10 * 60 + 4), "৫:১০:০৪ ভোর");
});

test("getActivePrayerInfo identifies current waqt, live clock, and dynamic countdown", () => {
  // 20:30:15 Asia/Dhaka = 14:30:15 UTC -> Isha active, counting down to Fajr
  const ishaTime = new Date("2026-12-01T14:30:15Z");
  const info = getActivePrayerInfo(ishaTime);
  assert.equal(info.currentKey, "isha");
  assert.equal(info.nextKey, "fajr");
  assert.equal(info.countdownTitleBn, "এশা শেষ হতে বাকি");
  assert.equal(info.currentClockBn, "৮:৩০:১৫ রাত");
  assert.ok(info.secondsRemaining > 0 && info.secondsRemaining < 45000);
  assert.ok(info.waqtRemainingPercent > 0 && info.waqtRemainingPercent <= 100);

  // 05:30:00 Asia/Dhaka = 23:30:00 UTC previous day -> Fajr active, counting down to Sunrise
  const fajrTime = new Date("2026-11-30T23:30:00Z");
  const fajrInfo = getActivePrayerInfo(fajrTime);
  assert.equal(fajrInfo.currentKey, "fajr");
  assert.equal(fajrInfo.countdownTitleBn, "ফজর শেষ হতে বাকি");
  assert.ok(fajrInfo.secondsRemaining > 0 && fajrInfo.secondsRemaining < 7200);
});

test("getAmalDateString and isAmalDateEditable roll over at Fajr start time", () => {
  const dec2Schedule = calculateJashorePrayerTimes("2026-12-02");
  // Build UTC instant for 1 minute BEFORE Fajr on 2026-12-02 (Asia/Dhaka = UTC+6)
  const beforeFajrMin = dec2Schedule.fajr - 1;
  const beforeFajrUtc = new Date(
    Date.UTC(2026, 11, 2, 0, beforeFajrMin) - 6 * 3600 * 1000
  );
  assert.equal(getAmalDateString(beforeFajrUtc), "2026-12-01");
  assert.equal(isAmalDateEditable("2026-12-01", beforeFajrUtc), true);
  assert.equal(isAmalDateEditable("2026-12-02", beforeFajrUtc), false);
  assert.equal(isAmalDateEditable("2026-11-30", beforeFajrUtc), true);
  assert.equal(isAmalDateEditable("2019-12-31", beforeFajrUtc), false);

  // Build UTC instant AT Fajr start time on 2026-12-02 (Asia/Dhaka = UTC+6)
  const atFajrUtc = new Date(
    Date.UTC(2026, 11, 2, 0, dec2Schedule.fajr) - 6 * 3600 * 1000
  );
  assert.equal(getAmalDateString(atFajrUtc), "2026-12-02");
  assert.equal(isAmalDateEditable("2026-12-02", atFajrUtc), true);
  assert.equal(isAmalDateEditable("2026-12-01", atFajrUtc), true);
  assert.equal(isAmalDateEditable("2026-12-03", atFajrUtc), false);
});
