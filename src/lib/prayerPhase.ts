import type { PrayerName } from "@/types/amal";
import {
  getClockInTimezone,
  type DailyPrayerSchedule,
} from "@/lib/prayerTimes";
import { bn } from "@/lib/i18n/todayBn";

/* ───────────────────────────── Phase keys & metadata ───────────────────── */

export const PHASE_KEYS = [
  "fajr",
  "duha",
  "dhuhr",
  "asr",
  "maghrib",
  "isha",
] as const;

export type PhaseKey = (typeof PHASE_KEYS)[number];

export type ScheduleKey = keyof DailyPrayerSchedule;

export interface PhaseMeta {
  key: PhaseKey;
  /** The waqt that is "current" in this phase; null in duha. */
  prayer: PrayerName | null;
  /** The next waqt to start after this phase. */
  nextPrayer: PrayerName;
  /** Schedule entry where the phase starts. */
  startsAt: ScheduleKey;
  /** Schedule entry where the phase ends ("nextFajr" for isha). */
  endsAt: ScheduleKey | "nextFajr";
  /** Sun between Fajr and Maghrib, crescent between Maghrib and the next Fajr. */
  celestial: "sun" | "moon";
  /** The "এখন" chip is hidden in duha. */
  showNowChip: boolean;
}

export const PHASE_META: Record<PhaseKey, PhaseMeta> = {
  fajr: { key: "fajr", prayer: "fajr", nextPrayer: "dhuhr", startsAt: "fajr", endsAt: "sunrise", celestial: "sun", showNowChip: true },
  duha: { key: "duha", prayer: null, nextPrayer: "dhuhr", startsAt: "sunrise", endsAt: "dhuhr", celestial: "sun", showNowChip: false },
  dhuhr: { key: "dhuhr", prayer: "dhuhr", nextPrayer: "asr", startsAt: "dhuhr", endsAt: "asr", celestial: "sun", showNowChip: true },
  asr: { key: "asr", prayer: "asr", nextPrayer: "maghrib", startsAt: "asr", endsAt: "maghrib", celestial: "sun", showNowChip: true },
  maghrib: { key: "maghrib", prayer: "maghrib", nextPrayer: "isha", startsAt: "maghrib", endsAt: "isha", celestial: "moon", showNowChip: true },
  isha: { key: "isha", prayer: "isha", nextPrayer: "fajr", startsAt: "isha", endsAt: "nextFajr", celestial: "moon", showNowChip: true },
};

/* ───────────────────────────── Clock helpers ───────────────────────────── */

const DAY_SEC = 86400;
/** Jashore / Asia/Dhaka. Matches `JUST_COORDS.timezoneHours` in prayerTimes.ts. */
const DHAKA_OFFSET_SEC = 6 * 3600;

/** Seconds since Dhaka midnight (0..86399) for any instant. Pure, no Intl. */
export function getDhakaSecondsOfDay(now: Date): number {
  const utcSec = Math.floor(now.getTime() / 1000);
  return (((utcSec + DHAKA_OFFSET_SEC) % DAY_SEC) + DAY_SEC) % DAY_SEC;
}

export interface PhaseOptions {
  /**
   * Tomorrow's Fajr in minutes-from-midnight. Optional: when omitted, the next
   * Fajr is assumed to be today's Fajr + 24h (off by about a minute at most).
   */
  nextFajrMinutes?: number;
  /** Optional IANA timezone for GPS regions outside Asia/Dhaka. */
  timeZone?: string;
}

function nextFajrSeconds(
  schedule: DailyPrayerSchedule,
  options?: PhaseOptions
): number {
  const minutes = options?.nextFajrMinutes ?? schedule.fajr;
  return minutes * 60 + DAY_SEC;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/* ───────────────────────────── getPhase ────────────────────────────────── */

export interface PhaseState {
  phase: PhaseKey;
  /** Current waqt, or null during duha. */
  prayer: PrayerName | null;
  /** Next waqt that will start. */
  nextPrayer: PrayerName;
  /** Start of that waqt in seconds since Dhaka midnight (may exceed 86400 for tomorrow's Fajr). */
  nextPrayerStartSec: number;
  /** Seconds since Dhaka midnight. */
  nowSec: number;
  startSec: number;
  endSec: number;
  secondsRemaining: number;
  /** 0..1 elapsed within the phase. */
  progress: number;
  /** 0..1 along the Fajr to next-Fajr Amal day (drives the DayArc marker). */
  dayFraction: number;
  celestial: "sun" | "moon";
}

/**
 * Pure phase function. `schedule` must be the schedule of the Dhaka calendar
 * date that `now` falls on (what `calculateJashorePrayerTimes(getLocalDateString(now))`
 * returns). A phase starts at its boundary instant: at exactly Dhuhr start the
 * phase is `dhuhr`. Between midnight and Fajr the phase is `isha`.
 */
export function getPhase(
  now: Date,
  schedule: DailyPrayerSchedule,
  options: PhaseOptions = {}
): PhaseState {
  const nowSec =
    options.timeZone && options.timeZone !== "Asia/Dhaka"
      ? getClockInTimezone(now, options.timeZone).nowSeconds
      : getDhakaSecondsOfDay(now);
  const s = {
    fajr: schedule.fajr * 60,
    sunrise: schedule.sunrise * 60,
    dhuhr: schedule.dhuhr * 60,
    asr: schedule.asr * 60,
    maghrib: schedule.maghrib * 60,
    isha: schedule.isha * 60,
  };
  const nextFajr = nextFajrSeconds(schedule, options);

  let phase: PhaseKey;
  let startSec: number;
  let endSec: number;
  let nextPrayerStartSec: number;

  if (nowSec < s.fajr) {
    phase = "isha";
    startSec = s.isha - DAY_SEC;
    endSec = s.fajr;
    nextPrayerStartSec = s.fajr;
  } else if (nowSec < s.sunrise) {
    phase = "fajr";
    startSec = s.fajr;
    endSec = s.sunrise;
    nextPrayerStartSec = s.dhuhr;
  } else if (nowSec < s.dhuhr) {
    phase = "duha";
    startSec = s.sunrise;
    endSec = s.dhuhr;
    nextPrayerStartSec = s.dhuhr;
  } else if (nowSec < s.asr) {
    phase = "dhuhr";
    startSec = s.dhuhr;
    endSec = s.asr;
    nextPrayerStartSec = s.asr;
  } else if (nowSec < s.maghrib) {
    phase = "asr";
    startSec = s.asr;
    endSec = s.maghrib;
    nextPrayerStartSec = s.maghrib;
  } else if (nowSec < s.isha) {
    phase = "maghrib";
    startSec = s.maghrib;
    endSec = s.isha;
    nextPrayerStartSec = s.isha;
  } else {
    phase = "isha";
    startSec = s.isha;
    endSec = nextFajr;
    nextPrayerStartSec = nextFajr;
  }

  const dayLength = nextFajr - s.fajr;
  const offset = nowSec >= s.fajr ? nowSec - s.fajr : nowSec + DAY_SEC - s.fajr;
  const meta = PHASE_META[phase];

  return {
    phase,
    prayer: meta.prayer,
    nextPrayer: meta.nextPrayer,
    nextPrayerStartSec,
    nowSec,
    startSec,
    endSec,
    secondsRemaining: Math.max(0, endSec - nowSec),
    progress: clamp01((nowSec - startSec) / Math.max(1, endSec - startSec)),
    dayFraction: clamp01(offset / Math.max(1, dayLength)),
    celestial: meta.celestial,
  };
}

/* ───────────────────────────── Day timeline ────────────────────────────── */

export interface DayTimeline {
  /** Length of the Fajr to next-Fajr day in seconds. */
  lengthSec: number;
  /** Position of each event as a 0..1 fraction of the Amal day. Fajr is 0. */
  fractions: Record<PrayerName | "sunrise", number>;
}

/** Fractions of the Amal day (Fajr to next Fajr) at which each event starts. */
export function getDayTimeline(
  schedule: DailyPrayerSchedule,
  options: PhaseOptions = {}
): DayTimeline {
  const fajrSec = schedule.fajr * 60;
  const lengthSec = Math.max(1, nextFajrSeconds(schedule, options) - fajrSec);
  const frac = (minutes: number) => clamp01((minutes * 60 - fajrSec) / lengthSec);
  return {
    lengthSec,
    fractions: {
      fajr: 0,
      sunrise: frac(schedule.sunrise),
      dhuhr: frac(schedule.dhuhr),
      asr: frac(schedule.asr),
      maghrib: frac(schedule.maghrib),
      isha: frac(schedule.isha),
    },
  };
}

/* ───────────────────────────── Countdown ───────────────────────────────── */

export interface CountdownParts {
  /** "hm" above one hour, "ms" (live mm:ss) below it. */
  mode: "hm" | "ms";
  /** e.g. "৩ ঘণ্টা ১৫ মিনিট" or "১৫:২২" (without the trailing "বাকি"). */
  durationBn: string;
  /** "বাকি" */
  suffixBn: string;
  /** Full sentence, e.g. "৩ ঘণ্টা ১৫ মিনিট বাকি" (prefix included when given). */
  fullBn: string;
}

/**
 * More than 1 hour left: "৩ ঘণ্টা ১৫ মিনিট বাকি". Under 1 hour: "১৫:২২ বাকি".
 * Pass `prefixBn` for the duha form ("যোহর শুরু হতে ২ ঘণ্টা বাকি").
 */
export function formatCountdown(
  secondsRemaining: number,
  prefixBn?: string
): CountdownParts {
  const safe = Math.max(0, Math.floor(secondsRemaining));
  let mode: CountdownParts["mode"];
  let durationBn: string;
  if (safe >= 3600) {
    mode = "hm";
    durationBn = bn.countdown.hm(Math.floor(safe / 3600), Math.floor((safe % 3600) / 60));
  } else {
    mode = "ms";
    durationBn = bn.countdown.ms(Math.floor(safe / 60), safe % 60);
  }
  const suffixBn = bn.countdown.suffix;
  return {
    mode,
    durationBn,
    suffixBn,
    fullBn: `${prefixBn ? `${prefixBn} ` : ""}${durationBn} ${suffixBn}`,
  };
}
