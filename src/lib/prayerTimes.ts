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
 * Returns Asia/Dhaka date string and current minute-of-day from any Date.
 */
function getDhakaClock(now: Date): { dateStr: string; nowMinutes: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";
  const dateStr = `${get("year")}-${get("month")}-${get("day")}`;
  const hourNum = Number(get("hour")) % 24;
  const minuteNum = Number(get("minute"));
  return { dateStr, nowMinutes: hourNum * 60 + minuteNum };
}

/**
 * Computes active waqt, upcoming waqt, and remaining time for JUST/Jashore.
 */
export function getActivePrayerInfo(now: Date = new Date()): ActivePrayerInfo {
  const { dateStr, nowMinutes } = getDhakaClock(now);
  const schedule = calculateJashorePrayerTimes(dateStr);

  const formattedTimes: Record<PrayerName, string> = {
    fajr: formatMinutesToBangla(schedule.fajr),
    dhuhr: formatMinutesToBangla(schedule.dhuhr),
    asr: formatMinutesToBangla(schedule.asr),
    maghrib: formatMinutesToBangla(schedule.maghrib),
    isha: formatMinutesToBangla(schedule.isha),
  };

  if (nowMinutes < schedule.fajr) {
    return {
      currentKey: "isha",
      currentLabelBn: "এশার শেষ সময়",
      currentPeriodNoteBn: "ফজরের আগে তাহাজ্জুদ ও প্রস্তুতি",
      nextKey: "fajr",
      nextLabelBn: "ফজর",
      nextTimeBn: formattedTimes.fajr,
      minutesRemaining: schedule.fajr - nowMinutes,
      schedule,
      formattedTimes,
    };
  }

  if (nowMinutes < schedule.sunrise) {
    return {
      currentKey: "fajr",
      currentLabelBn: "ফজরের ওয়াক্ত",
      currentPeriodNoteBn: `সূর্যোদয় ${formatMinutesToBangla(schedule.sunrise)} পর্যন্ত`,
      nextKey: "dhuhr",
      nextLabelBn: "যোহর",
      nextTimeBn: formattedTimes.dhuhr,
      minutesRemaining: schedule.dhuhr - nowMinutes,
      schedule,
      formattedTimes,
    };
  }

  if (nowMinutes < schedule.dhuhr) {
    return {
      currentKey: null,
      currentLabelBn: "চাশত ও দুহা",
      currentPeriodNoteBn: "ইশরাক-চাশত নফলের উত্তম সময়",
      nextKey: "dhuhr",
      nextLabelBn: "যোহর",
      nextTimeBn: formattedTimes.dhuhr,
      minutesRemaining: schedule.dhuhr - nowMinutes,
      schedule,
      formattedTimes,
    };
  }

  if (nowMinutes < schedule.asr) {
    return {
      currentKey: "dhuhr",
      currentLabelBn: "যোহরের ওয়াক্ত",
      currentPeriodNoteBn: `আসর ${formattedTimes.asr} পর্যন্ত`,
      nextKey: "asr",
      nextLabelBn: "আসর",
      nextTimeBn: formattedTimes.asr,
      minutesRemaining: schedule.asr - nowMinutes,
      schedule,
      formattedTimes,
    };
  }

  if (nowMinutes < schedule.maghrib) {
    return {
      currentKey: "asr",
      currentLabelBn: "আসরের ওয়াক্ত",
      currentPeriodNoteBn: `মাগরিব ${formattedTimes.maghrib} পর্যন্ত`,
      nextKey: "maghrib",
      nextLabelBn: "মাগরিব",
      nextTimeBn: formattedTimes.maghrib,
      minutesRemaining: schedule.maghrib - nowMinutes,
      schedule,
      formattedTimes,
    };
  }

  if (nowMinutes < schedule.isha) {
    return {
      currentKey: "maghrib",
      currentLabelBn: "মাগরিবের ওয়াক্ত",
      currentPeriodNoteBn: `এশা ${formattedTimes.isha} পর্যন্ত`,
      nextKey: "isha",
      nextLabelBn: "এশা",
      nextTimeBn: formattedTimes.isha,
      minutesRemaining: schedule.isha - nowMinutes,
      schedule,
      formattedTimes,
    };
  }

  return {
    currentKey: "isha",
    currentLabelBn: "এশার ওয়াক্ত",
    currentPeriodNoteBn: `ফজর ${formattedTimes.fajr} পর্যন্ত`,
    nextKey: "fajr",
    nextLabelBn: "ফজর",
    nextTimeBn: formattedTimes.fajr,
    minutesRemaining: 1440 - nowMinutes + schedule.fajr,
    schedule,
    formattedTimes,
  };
}
