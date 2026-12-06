import {
  calculateWaqtPoints,
  getJamatField,
  getSunnahField,
  getStatusField,
  isPrayerDone,
} from "@/lib/scoring";
import type {
  DailyPrayerLog,
  Gender,
  PrayerName,
  PrayerStatus,
} from "@/types/amal";

/**
 * Point values for the Today UI, derived by probing the real
 * `calculateWaqtPoints` so the UI can never drift from scoring.ts.
 * (scoring.ts keeps its rule tables private, so we measure instead of copying.)
 */

export type FardStatus = Exclude<PrayerStatus, "pending">;

export interface WaqtPointValues {
  /** Fard points per status. For "ontime" this is what a SOLO male earns, or the full amount for a female member. */
  fard: Record<FardStatus, number>;
  /** Extra points for the sunnah chip. */
  sunnah: number;
  /** Extra points for the Witr chip (Isha only, 0 for other waqts). */
  witr: number;
  /** Extra points when jamat is ticked on an on-time fard. 0 when there is no jamat chip (female). */
  jamatBonus: number;
  /** Highest achievable points for this waqt (Fajr 20, Dhuhr/Asr/Maghrib 5, Isha 6). */
  max: number;
  /** Whether a jamat chip should be shown at all. */
  hasJamatChip: boolean;
  /** Whether a Witr chip should be shown (Isha only). */
  hasWitrChip: boolean;
}

function probe(
  prayer: PrayerName,
  gender: Gender,
  status: PrayerStatus,
  sunnah = false,
  jamat = false,
  witr = false
): number {
  const log = {
    [getStatusField(prayer)]: status,
    [getSunnahField(prayer)]: sunnah,
    [getJamatField(prayer)]: jamat,
    witr_done: witr,
  } as Partial<DailyPrayerLog>;
  return calculateWaqtPoints(prayer, log, gender);
}

export function hasJamatChip(gender: Gender): boolean {
  return gender !== "female";
}

export function getWaqtPointValues(
  prayer: PrayerName,
  gender: Gender
): WaqtPointValues {
  const ontime = probe(prayer, gender, "ontime");
  const jamatChip = hasJamatChip(gender);
  const witrChip = prayer === "isha";
  const jamatBonus = jamatChip
    ? probe(prayer, gender, "ontime", false, true) - ontime
    : 0;
  const sunnah = probe(prayer, gender, "ontime", true) - ontime;
  const witr = witrChip
    ? probe(prayer, gender, "ontime", false, false, true) - ontime
    : 0;
  return {
    fard: {
      ontime,
      late: probe(prayer, gender, "late"),
      qaza: probe(prayer, gender, "qaza"),
      excused: probe(prayer, gender, "excused"),
    },
    sunnah,
    witr,
    jamatBonus,
    max: probe(prayer, gender, "ontime", true, jamatChip, witrChip),
    hasJamatChip: jamatChip,
    hasWitrChip: witrChip,
  };
}

/** Points one "সব সম্পন্ন" tap adds to a fresh waqt. */
export function getQuickLogPoints(prayer: PrayerName, gender: Gender): number {
  return getWaqtPointValues(prayer, gender).max;
}

/** The log fields a quick log writes: on-time fard + sunnah (+ jamat when available, + witr for Isha). */
export function getQuickLogPatch(
  prayer: PrayerName,
  gender: Gender
): Partial<DailyPrayerLog> {
  return {
    [getStatusField(prayer)]: "ontime",
    [getSunnahField(prayer)]: true,
    [getJamatField(prayer)]: hasJamatChip(gender),
    ...(prayer === "isha" ? { witr_done: true } : {}),
  } as Partial<DailyPrayerLog>;
}

export type WaqtLogState = "none" | "partial" | "full";

/**
 * none    nothing logged for this waqt
 * partial something is logged but there is still a chip left to tick
 * full    nothing more to prompt for. On-time needs sunnah (+ jamat when the
 *         member has that chip, + witr for Isha); late/qaza need sunnah (+ witr for Isha);
 *         excused is complete as is (scoring clears jamat/sunnah/witr for excused).
 */
export function getWaqtLogState(
  log: Partial<DailyPrayerLog>,
  prayer: PrayerName,
  gender: Gender
): WaqtLogState {
  const status = (log[getStatusField(prayer)] ?? "pending") as PrayerStatus;
  const witrOk = prayer !== "isha" || Boolean(log.witr_done);
  if (!isPrayerDone(status)) {
    return prayer === "isha" && Boolean(log.witr_done) ? "partial" : "none";
  }
  if (status === "excused") return "full";
  const sunnah = Boolean(log[getSunnahField(prayer)]);
  const jamat = Boolean(log[getJamatField(prayer)]);
  if (status === "ontime") {
    return sunnah && witrOk && (jamat || !hasJamatChip(gender))
      ? "full"
      : "partial";
  }
  return sunnah && witrOk ? "full" : "partial";
}
