import { toBanglaNumber } from "@/lib/scoring";
import type { PrayerName } from "@/types/amal";

export interface DailyPrayerSchedule {
  fajr: number; // minutes from midnight (0..1439)
  sunrise: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
}

export interface ActivePrayerInfo {
  currentKey: PrayerName | null;
  currentLabelBn: string;
  currentPeriodNoteBn: string;
  currentClockBn: string;
  countdownTitleBn: string;
  countdownHmsBn: string;
  secondsRemaining: number;
  waqtRemainingPercent: number;
  nextKey: PrayerName;
  nextLabelBn: string;
  nextTimeBn: string;
  minutesRemaining: number;
  schedule: DailyPrayerSchedule;
  formattedTimes: Record<PrayerName, string>;
}

// JUST Campus, Ambottola, Jashore (default campaign reference)
const JUST_COORDS = {
  lat: 23.2335,
  lng: 89.1243,
  timezoneHours: 6,
};

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function dsin(deg: number): number {
  return Math.sin(deg * DEG_TO_RAD);
}

function dcos(deg: number): number {
  return Math.cos(deg * DEG_TO_RAD);
}

function dtan(deg: number): number {
  return Math.tan(deg * DEG_TO_RAD);
}

function normalizeAngle(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function normalizeHours(hours: number): number {
  return ((hours % 24) + 24) % 24;
}

function toJulianDay(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    b -
    1524.5
  );
}

function hourAngleForAltitude(
  altitudeDeg: number,
  lat: number,
  declDeg: number
): number {
  const numerator = dsin(altitudeDeg) - dsin(lat) * dsin(declDeg);
  const denominator = dcos(lat) * dcos(declDeg);
  const ratio = Math.max(-1, Math.min(1, numerator / denominator));
  return (Math.acos(ratio) * RAD_TO_DEG) / 15;
}

function toMinutes(hours: number): number {
  return Math.round(hours * 60);
}

/**
 * Computes local prayer times (in minutes since midnight) for a YYYY-MM-DD date
 * using Bangladesh Islamic Foundation angles (Fajr 18°, Isha 18°) and Hanafi Asr.
 */
export function calculateJashorePrayerTimes(
  dateStr: string
): DailyPrayerSchedule {
  const [year, month, day] = dateStr.split("-").map(Number);
  const jd =
    toJulianDay(year || 2026, month || 12, day || 1) +
    (12 - JUST_COORDS.timezoneHours) / 24;
  const d = jd - 2451545.0;

  const g = normalizeAngle(357.529 + 0.98560028 * d);
  const q = normalizeAngle(280.459 + 0.98564736 * d);
  const eclipticLon = normalizeAngle(
    q + 1.915 * dsin(g) + 0.02 * dsin(2 * g)
  );
  const obliquity = 23.439 - 0.00000036 * d;

  const ra =
    normalizeHours(
      (Math.atan2(
        dcos(obliquity) * dsin(eclipticLon),
        dcos(eclipticLon)
      ) *
        RAD_TO_DEG) /
        15
    );
  const eqt = q / 15 - ra;
  const normalizedEqt = eqt > 12 ? eqt - 24 : eqt < -12 ? eqt + 24 : eqt;

  const declDeg =
    Math.asin(dsin(obliquity) * dsin(eclipticLon)) * RAD_TO_DEG;

  const solarNoon =
    12 +
    JUST_COORDS.timezoneHours -
    JUST_COORDS.lng / 15 -
    normalizedEqt;

  const fajrDelta = hourAngleForAltitude(-18, JUST_COORDS.lat, declDeg);
  const sunDelta = hourAngleForAltitude(-0.833, JUST_COORDS.lat, declDeg);
  const asrShadowFactor = 2 + dtan(Math.abs(JUST_COORDS.lat - declDeg));
  const asrAltitude = Math.atan(1 / asrShadowFactor) * RAD_TO_DEG;
  const asrDelta = hourAngleForAltitude(asrAltitude, JUST_COORDS.lat, declDeg);
  const ishaDelta = hourAngleForAltitude(-18, JUST_COORDS.lat, declDeg);

  return {
    fajr: toMinutes(solarNoon - fajrDelta),
    sunrise: toMinutes(solarNoon - sunDelta),
    dhuhr: toMinutes(solarNoon) + 1,
    asr: toMinutes(solarNoon + asrDelta),
    maghrib: toMinutes(solarNoon + sunDelta) + 1,
    isha: toMinutes(solarNoon + ishaDelta),
  };
}

/**
 * Formats minutes since midnight (0..1439) into a compact 12-hour Bangla time.
 */
export function formatMinutesToBangla(minutesTotal: number): string {
  const normalized = ((Math.round(minutesTotal) % 1440) + 1440) % 1440;
  const hours24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${toBanglaNumber(hours12)}:${toBanglaNumber(
    String(mins).padStart(2, "0")
  )}`;
}

export function formatMinutesRemainingBn(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hrs > 0 && mins > 0) {
    return `${toBanglaNumber(hrs)} ঘণ্টা ${toBanglaNumber(mins)} মি.`;
  }
  if (hrs > 0) {
    return `${toBanglaNumber(hrs)} ঘণ্টা`;
  }
  return `${toBanglaNumber(mins)} মিনিট`;
}

/**
 * Formats seconds since midnight into a Bangla 12-hour clock with period (e.g. ৮:৫৫:১২ রাত).
 */
export function formatSecondsClockBangla(secondsTotal: number): string {
  const normalized = ((Math.floor(secondsTotal) % 86400) + 86400) % 86400;
  const hours24 = Math.floor(normalized / 3600);
  const mins = Math.floor((normalized % 3600) / 60);
  const secs = normalized % 60;
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;

  let periodBn = "রাত";
  if (hours24 >= 4 && hours24 < 6) periodBn = "ভোর";
  else if (hours24 >= 6 && hours24 < 12) periodBn = "সকাল";
  else if (hours24 >= 12 && hours24 < 16) periodBn = "দুপুর";
  else if (hours24 >= 16 && hours24 < 18) periodBn = "বিকেল";
  else if (hours24 === 18) periodBn = "সন্ধ্যা";

  return `${toBanglaNumber(hours12)}:${toBanglaNumber(
    String(mins).padStart(2, "0")
  )}:${toBanglaNumber(String(secs).padStart(2, "0"))} ${periodBn}`;
}

/**
 * Formats remaining seconds as HH:MM:SS in Bangla numerals (e.g. ০১:১২:৪৫).
 */
export function formatCountdownHmsBn(secondsTotal: number): string {
  const safe = Math.max(0, Math.floor(secondsTotal));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${toBanglaNumber(String(hrs).padStart(2, "0"))}:${toBanglaNumber(
    String(mins).padStart(2, "0")
  )}:${toBanglaNumber(String(secs).padStart(2, "0"))}`;
}

/**
 * Returns Asia/Dhaka date string and current second-of-day from any Date.
 */
function getDhakaClock(now: Date): { dateStr: string; nowSeconds: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";
  const dateStr = `${get("year")}-${get("month")}-${get("day")}`;
  const hourNum = Number(get("hour")) % 24;
  const minuteNum = Number(get("minute"));
  const secondNum = Number(get("second"));
  return {
    dateStr,
    nowSeconds: hourNum * 3600 + minuteNum * 60 + secondNum,
  };
}

/**
 * Computes active waqt, live current clock, second-level countdown for the active window,
 * and remaining-time percentage for JUST/Jashore.
 */
export function getActivePrayerInfo(now: Date = new Date()): ActivePrayerInfo {
  const { dateStr, nowSeconds } = getDhakaClock(now);
  const schedule = calculateJashorePrayerTimes(dateStr);

  const formattedTimes: Record<PrayerName, string> = {
    fajr: formatMinutesToBangla(schedule.fajr),
    dhuhr: formatMinutesToBangla(schedule.dhuhr),
    asr: formatMinutesToBangla(schedule.asr),
    maghrib: formatMinutesToBangla(schedule.maghrib),
    isha: formatMinutesToBangla(schedule.isha),
  };

  const fajrSec = schedule.fajr * 60;
  const sunriseSec = schedule.sunrise * 60;
  const dhuhrSec = schedule.dhuhr * 60;
  const asrSec = schedule.asr * 60;
  const maghribSec = schedule.maghrib * 60;
  const ishaSec = schedule.isha * 60;

  interface WindowSpec {
    startSec: number;
    endSec: number;
    currentKey: PrayerName | null;
    currentLabelBn: string;
    currentPeriodNoteBn: string;
    countdownTitleBn: string;
    nextKey: PrayerName;
    nextLabelBn: string;
    nextTimeBn: string;
  }

  let activeWindow: WindowSpec;

  if (nowSeconds < fajrSec) {
    activeWindow = {
      startSec: ishaSec - 86400,
      endSec: fajrSec,
      currentKey: "isha",
      currentLabelBn: "এশার শেষ সময়",
      currentPeriodNoteBn: "ফজরের আগে তাহাজ্জুদ ও প্রস্তুতি",
      countdownTitleBn: "এশা শেষ হতে বাকি",
      nextKey: "fajr",
      nextLabelBn: "ফজর",
      nextTimeBn: formattedTimes.fajr,
    };
  } else if (nowSeconds < sunriseSec) {
    activeWindow = {
      startSec: fajrSec,
      endSec: sunriseSec,
      currentKey: "fajr",
      currentLabelBn: "ফজরের ওয়াক্ত",
      currentPeriodNoteBn: `সূর্যোদয় ${formatMinutesToBangla(schedule.sunrise)} পর্যন্ত`,
      countdownTitleBn: "ফজর শেষ হতে বাকি",
      nextKey: "dhuhr",
      nextLabelBn: "যোহর",
      nextTimeBn: formattedTimes.dhuhr,
    };
  } else if (nowSeconds < dhuhrSec) {
    activeWindow = {
      startSec: sunriseSec,
      endSec: dhuhrSec,
      currentKey: null,
      currentLabelBn: "চাশত ও দুহা",
      currentPeriodNoteBn: "ইশরাক-চাশত নফলের উত্তম সময়",
      countdownTitleBn: "যোহর শুরু হতে বাকি",
      nextKey: "dhuhr",
      nextLabelBn: "যোহর",
      nextTimeBn: formattedTimes.dhuhr,
    };
  } else if (nowSeconds < asrSec) {
    activeWindow = {
      startSec: dhuhrSec,
      endSec: asrSec,
      currentKey: "dhuhr",
      currentLabelBn: "যোহরের ওয়াক্ত",
      currentPeriodNoteBn: `আসর ${formattedTimes.asr} পর্যন্ত`,
      countdownTitleBn: "যোহর শেষ হতে বাকি",
      nextKey: "asr",
      nextLabelBn: "আসর",
      nextTimeBn: formattedTimes.asr,
    };
  } else if (nowSeconds < maghribSec) {
    activeWindow = {
      startSec: asrSec,
      endSec: maghribSec,
      currentKey: "asr",
      currentLabelBn: "আসরের ওয়াক্ত",
      currentPeriodNoteBn: `মাগরিব ${formattedTimes.maghrib} পর্যন্ত`,
      countdownTitleBn: "আসর শেষ হতে বাকি",
      nextKey: "maghrib",
      nextLabelBn: "মাগরিব",
      nextTimeBn: formattedTimes.maghrib,
    };
  } else if (nowSeconds < ishaSec) {
    activeWindow = {
      startSec: maghribSec,
      endSec: ishaSec,
      currentKey: "maghrib",
      currentLabelBn: "মাগরিবের ওয়াক্ত",
      currentPeriodNoteBn: `এশা ${formattedTimes.isha} পর্যন্ত`,
      countdownTitleBn: "মাগরিব শেষ হতে বাকি",
      nextKey: "isha",
      nextLabelBn: "এশা",
      nextTimeBn: formattedTimes.isha,
    };
  } else {
    activeWindow = {
      startSec: ishaSec,
      endSec: 86400 + fajrSec,
      currentKey: "isha",
      currentLabelBn: "এশার ওয়াক্ত",
      currentPeriodNoteBn: `ফজর ${formattedTimes.fajr} পর্যন্ত`,
      countdownTitleBn: "এশা শেষ হতে বাকি",
      nextKey: "fajr",
      nextLabelBn: "ফজর",
      nextTimeBn: formattedTimes.fajr,
    };
  }

  const secondsRemaining = Math.max(0, activeWindow.endSec - nowSeconds);
  const totalWindowSec = Math.max(1, activeWindow.endSec - activeWindow.startSec);
  const waqtRemainingPercent = Math.max(
    0,
    Math.min(100, Math.round((secondsRemaining / totalWindowSec) * 100))
  );

  return {
    currentKey: activeWindow.currentKey,
    currentLabelBn: activeWindow.currentLabelBn,
    currentPeriodNoteBn: activeWindow.currentPeriodNoteBn,
    currentClockBn: formatSecondsClockBangla(nowSeconds),
    countdownTitleBn: activeWindow.countdownTitleBn,
    countdownHmsBn: formatCountdownHmsBn(secondsRemaining),
    secondsRemaining,
    waqtRemainingPercent,
    nextKey: activeWindow.nextKey,
    nextLabelBn: activeWindow.nextLabelBn,
    nextTimeBn: activeWindow.nextTimeBn,
    minutesRemaining: Math.ceil(secondsRemaining / 60),
    schedule,
    formattedTimes,
  };
}

function getDhakaCalendarAndMinutes(now = new Date()): {
  calendarDate: string;
  minutesSinceMidnight: number;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }
  const year = map.year ?? "2026";
  const month = map.month ?? "01";
  const day = map.day ?? "01";
  const hour = Number(map.hour ?? "0") % 24;
  const minute = Number(map.minute ?? "0");
  return {
    calendarDate: `${year}-${month}-${day}`,
    minutesSinceMidnight: hour * 60 + minute,
  };
}

function shiftDateYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/**
 * Returns the active Amal day (YYYY-MM-DD in Asia/Dhaka).
 * Each Amal day starts at Jashore Fajr start time and ends right before
 * the next day's Fajr start time.
 */
export function getAmalDateString(now = new Date()): string {
  const { calendarDate, minutesSinceMidnight } = getDhakaCalendarAndMinutes(now);
  const todayFajrMinutes = calculateJashorePrayerTimes(calendarDate).fajr;
  if (minutesSinceMidnight < todayFajrMinutes) {
    return shiftDateYmd(calendarDate, -1);
  }
  return calendarDate;
}

/**
 * Returns true when `logDate` is a valid Amal day on or before the active
 * Fajr-to-Fajr Amal day (future dates and pre-2020 dates cannot be modified).
 */
export function isAmalDateEditable(logDate: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(logDate)) return false;
  return logDate >= "2020-01-01" && logDate <= getAmalDateString(now);
}
