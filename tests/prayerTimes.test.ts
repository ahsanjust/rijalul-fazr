import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateJashorePrayerTimes,
  calculatePrayerTimesForLocation,
  formatCountdownHmsBn,
  formatMinutesRemainingBn,
  formatMinutesToBangla,
  formatSecondsClockBangla,
  getActiveForbiddenTimeInfo,
  getActivePrayerInfo,
  getAmalDateString,
  getClockInTimezone,
  getForbiddenPrayerTimes,
  isAmalDateEditable,
  parseAladhanTimeToMinutes,
  shiftDateYmd,
} from "@/lib/prayerTimes";
import {
  DEFAULT_REMINDER_PREFS,
  evaluateAndFireReminders,
  saveReminderPreferences,
} from "@/lib/reminders";
import {
  BANGLADESH_PRAYER_REGIONS,
  createGpsPrayerRegion,
  findNearestRegion,
  getPrayerRegionById,
} from "@/lib/prayerRegions";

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

test("getForbiddenPrayerTimes computes ordered sunrise, zawal, and sunset forbidden windows", () => {
  const dec = calculateJashorePrayerTimes("2026-12-07");
  const windows = getForbiddenPrayerTimes(dec);

  assert.equal(windows.length, 3);
  assert.deepEqual(
    windows.map((w) => w.key),
    ["sunrise", "zawal", "sunset"]
  );

  const [sunrise, zawal, sunset] = windows;
  assert.equal(sunrise.startMinutes, dec.sunrise);
  assert.equal(sunrise.endMinutes, dec.sunrise + 15);
  assert.equal(zawal.startMinutes, dec.dhuhr - 6);
  assert.equal(zawal.endMinutes, dec.dhuhr);
  assert.equal(sunset.startMinutes, dec.maghrib - 15);
  assert.equal(sunset.endMinutes, dec.maghrib);

  assert.ok(sunrise.endMinutes < zawal.startMinutes);
  assert.ok(zawal.endMinutes < sunset.startMinutes);
});

test("getActiveForbiddenTimeInfo detects active forbidden windows and next transition", () => {
  const dateStr = "2026-12-07";
  const dec = calculateJashorePrayerTimes(dateStr);
  const nextDec = calculateJashorePrayerTimes("2026-12-08");
  const dhakaInstant = (minutes: number, extraSec = 0) =>
    new Date(
      Date.UTC(2026, 11, 7, 0, minutes, extraSec) - 6 * 3600 * 1000
    );

  // Inside sunrise forbidden window (5 mins after sunrise)
  const atSunrise = getActiveForbiddenTimeInfo(
    dhakaInstant(dec.sunrise + 5),
    dec,
    nextDec
  );
  assert.equal(atSunrise.isForbidden, true);
  assert.equal(atSunrise.current?.key, "sunrise");
  assert.equal(atSunrise.secondsRemaining, 10 * 60);
  assert.equal(atSunrise.next.key, "zawal");

  // Just after sunrise window ends -> safe Duha time, next is zawal
  const afterSunrise = getActiveForbiddenTimeInfo(
    dhakaInstant(dec.sunrise + 15),
    dec,
    nextDec
  );
  assert.equal(afterSunrise.isForbidden, false);
  assert.equal(afterSunrise.current, null);
  assert.equal(afterSunrise.next.key, "zawal");

  // Inside zawal window (2 mins before Dhuhr)
  const atZawal = getActiveForbiddenTimeInfo(
    dhakaInstant(dec.dhuhr - 2),
    dec,
    nextDec
  );
  assert.equal(atZawal.isForbidden, true);
  assert.equal(atZawal.current?.key, "zawal");
  assert.equal(atZawal.secondsRemaining, 2 * 60);
  assert.equal(atZawal.next.key, "sunset");

  // Inside sunset window (10 mins before Maghrib)
  const atSunset = getActiveForbiddenTimeInfo(
    dhakaInstant(dec.maghrib - 10),
    dec,
    nextDec
  );
  assert.equal(atSunset.isForbidden, true);
  assert.equal(atSunset.current?.key, "sunset");
  assert.equal(atSunset.secondsRemaining, 10 * 60);
  assert.equal(atSunset.next.key, "sunrise");
  assert.equal(atSunset.next.startMinutes, nextDec.sunrise);

  // At Maghrib -> forbidden window ended
  const atMaghrib = getActiveForbiddenTimeInfo(
    dhakaInstant(dec.maghrib),
    dec,
    nextDec
  );
  assert.equal(atMaghrib.isForbidden, false);
  assert.equal(atMaghrib.current, null);
  assert.equal(atMaghrib.next.key, "sunrise");
});

test("parseAladhanTimeToMinutes parses AlAdhan timestamps and rejects invalid input", () => {
  assert.equal(parseAladhanTimeToMinutes("05:12 (+06)"), 5 * 60 + 12);
  assert.equal(parseAladhanTimeToMinutes("17:18"), 17 * 60 + 18);
  assert.equal(parseAladhanTimeToMinutes("00:05 (+06)"), 5);
  assert.equal(parseAladhanTimeToMinutes("24:10"), null);
  assert.equal(parseAladhanTimeToMinutes("invalid"), null);
});

test("calculatePrayerTimesForLocation reflects Bangladesh east-to-west longitude shift", () => {
  const ctg = getPrayerRegionById("chattogram")!;
  const dhaka = getPrayerRegionById("dhaka")!;
  const jashore = getPrayerRegionById("just-jashore")!;
  assert.ok(ctg && dhaka && jashore);
  assert.ok(BANGLADESH_PRAYER_REGIONS.length >= 15);

  const ctgSchedule = calculatePrayerTimesForLocation("2026-12-07", ctg);
  const dhakaSchedule = calculatePrayerTimesForLocation("2026-12-07", dhaka);
  const jashoreSchedule = calculatePrayerTimesForLocation("2026-12-07", jashore);

  // Eastern cities reach solar noon (Dhuhr) earlier than western cities
  assert.ok(ctgSchedule.dhuhr < dhakaSchedule.dhuhr);
  assert.ok(dhakaSchedule.dhuhr < jashoreSchedule.dhuhr);
});

test("findNearestRegion and createGpsPrayerRegion resolve nearest Bangladesh district cleanly", () => {
  const nearDhaka = findNearestRegion(23.81, 90.41);
  assert.equal(nearDhaka.region.id, "dhaka");
  assert.ok(nearDhaka.distanceKm < 2);

  const gpsRegion = createGpsPrayerRegion(23.8103, 90.4125);
  assert.equal(gpsRegion.isCustomGps, true);
  assert.ok(gpsRegion.nameBn.includes("ঢাকা"));
});

test("getClockInTimezone resolves local calendar date and Friday across timezones", () => {
  // 2026-12-05T04:00:00Z is Saturday 10:00 AM in Asia/Dhaka, Friday 11:00 PM in America/New_York
  const instant = new Date("2026-12-05T04:00:00Z");
  const dhaka = getClockInTimezone(instant, "Asia/Dhaka");
  const ny = getClockInTimezone(instant, "America/New_York");

  assert.equal(dhaka.dateStr, "2026-12-05");
  assert.equal(dhaka.nowSeconds, 10 * 3600);
  assert.equal(dhaka.isFriday, false);

  assert.equal(ny.dateStr, "2026-12-04");
  assert.equal(ny.nowSeconds, 23 * 3600);
  assert.equal(ny.isFriday, true);
  assert.equal(shiftDateYmd(ny.dateStr, 1), "2026-12-05");
});

test("evaluateAndFireReminders fires once per forbidden window when enabled", async () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevNotification = (globalThis as { Notification?: unknown }).Notification;
  const prevNavigator = (globalThis as { navigator?: unknown }).navigator;
  const store = new Map<string, string>();
  const fired: Array<{ title: string; tag?: string }> = [];

  class MockNotification {
    static permission: NotificationPermission = "granted";
    constructor(title: string, opts?: NotificationOptions) {
      fired.push({ title, tag: opts?.tag });
    }
  }

  Object.defineProperty(globalThis, "window", {
    value: {
      Notification: MockNotification,
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, "Notification", {
    value: MockNotification,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, "navigator", {
    value: {},
    configurable: true,
    writable: true,
  });

  try {
    const dec = calculateJashorePrayerTimes("2026-12-07");
    const zawalMoment = new Date(
      Date.UTC(2026, 11, 7, 0, dec.dhuhr - 3, 0) - 6 * 3600 * 1000
    );

    saveReminderPreferences({
      ...DEFAULT_REMINDER_PREFS,
      enabled: true,
      forbiddenTime: true,
    });
    await evaluateAndFireReminders(zawalMoment);
    await evaluateAndFireReminders(zawalMoment);

    assert.equal(fired.length, 1);
    assert.ok(fired[0].title.includes("যাওয়াল"));
    assert.equal(fired[0].tag, "rf-forbidden-zawal-2026-12-07");
  } finally {
    if (prevWindow === undefined) Reflect.deleteProperty(globalThis, "window");
    else
      Object.defineProperty(globalThis, "window", {
        value: prevWindow,
        configurable: true,
        writable: true,
      });
    if (prevNotification === undefined)
      Reflect.deleteProperty(globalThis, "Notification");
    else
      Object.defineProperty(globalThis, "Notification", {
        value: prevNotification,
        configurable: true,
        writable: true,
      });
    if (prevNavigator === undefined)
      Reflect.deleteProperty(globalThis, "navigator");
    else
      Object.defineProperty(globalThis, "navigator", {
        value: prevNavigator,
        configurable: true,
        writable: true,
      });
  }
});
