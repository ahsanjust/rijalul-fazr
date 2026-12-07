import {
  EXTRA_AMAL_METADATA,
  EXTRA_AMALS_MAX_POINTS,
  FAJR_MAX_POINTS,
  ISHA_MAX_POINTS,
  MAX_DAILY_POINTS,
  NAFL_SUBITEMS,
  OTHER_WAQT_MAX_POINTS,
  PRAYER_METADATA,
  WITR_POINTS,
  createEmptyPrayerLog,
} from "@/types/amal";
import type {
  DailyPrayerLog,
  Gender,
  NaflDetailsMap,
  PrayerName,
  PrayerStatus,
} from "@/types/amal";

interface WaqtPointsRule {
  sunnah: number;
  ontimeJamat: number;
  ontimeSolo: number;
  late: number;
  qaza: number;
  excused: number;
}

const FAJR_POINTS_RULE: WaqtPointsRule = {
  sunnah: 5,
  ontimeJamat: 15,
  ontimeSolo: 10,
  late: 10,
  qaza: 5,
  excused: 15,
};

const OTHER_WAQT_POINTS_RULE: WaqtPointsRule = {
  sunnah: 2,
  ontimeJamat: 3,
  ontimeSolo: 2,
  late: 2,
  qaza: 1,
  excused: 3,
};

export function isPrayerDone(status: PrayerStatus): boolean {
  return status !== "pending";
}

/**
 * Returns true when a prayer status counts toward the Fajr streak
 * (on-time within the waqt or with Jamat; legacy "late" maps to on-time).
 * Qaza and Excused do NOT increment the Fajr streak.
 */
export function isFajrStreakStatus(status: PrayerStatus): boolean {
  return status === "ontime" || status === "late";
}

/**
 * Returns true when an excused (ওজর) Fajr day for a female member pauses/bridges
 * the Fajr streak without breaking it or incrementing the streak count.
 */
export function isFajrStreakBridgeStatus(
  status: PrayerStatus,
  gender: Gender = "male"
): boolean {
  return gender === "female" && status === "excused";
}

/**
 * Returns true when `dateStr` is a real Gregorian calendar date in YYYY-MM-DD format.
 */
export function isValidCalendarDate(dateStr: unknown): dateStr is string {
  if (typeof dateStr !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() + 1 === m &&
    dt.getUTCDate() === d
  );
}

/**
 * Shifts a YYYY-MM-DD date string by `delta` calendar days using UTC arithmetic.
 */
export function addDaysToDateStr(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + delta);
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Computes current and best Fajr streaks across a lookback window.
 * Only on-time / Jamat Fajr days increment the streak; Qaza breaks it while
 * still earning daily Qaza points. Female Shariah-excused (ওজর) days bridge
 * the streak so it neither breaks nor artificially increments.
 */
export function computeFajrStreakStats(params: {
  todayStr: string;
  gender: Gender;
  statusByDate: ReadonlyMap<string, PrayerStatus>;
  lookbackDays?: number;
}): { currentFajrStreak: number; bestFajrStreak: number } {
  const { todayStr, gender, statusByDate, lookbackDays = 90 } = params;

  const todayStatus = statusByDate.get(todayStr) ?? "pending";
  // Before today is logged (pending), check whether yesterday's streak is active.
  // If today is explicitly logged as Qaza (or male excused), the streak breaks today.
  let cursor =
    todayStatus === "pending" ? addDaysToDateStr(todayStr, -1) : todayStr;

  let currentFajrStreak = 0;
  for (let steps = 0; steps <= lookbackDays; steps += 1) {
    const st = statusByDate.get(cursor) ?? "pending";
    if (isFajrStreakStatus(st)) {
      currentFajrStreak += 1;
      cursor = addDaysToDateStr(cursor, -1);
    } else if (isFajrStreakBridgeStatus(st, gender)) {
      cursor = addDaysToDateStr(cursor, -1);
    } else {
      break;
    }
  }

  let bestFajrStreak = 0;
  let running = 0;
  for (let i = lookbackDays; i >= 0; i -= 1) {
    const d = addDaysToDateStr(todayStr, -i);
    const st = statusByDate.get(d) ?? "pending";
    if (isFajrStreakStatus(st)) {
      running += 1;
      if (running > bestFajrStreak) bestFajrStreak = running;
    } else if (!isFajrStreakBridgeStatus(st, gender)) {
      running = 0;
    }
  }

  return { currentFajrStreak, bestFajrStreak };
}

export function getStatusField(prayer: PrayerName) {
  return `${prayer}_status` as const;
}

export function getSunnahField(prayer: PrayerName) {
  return `${prayer}_sunnah` as const;
}

export function getJamatField(prayer: PrayerName) {
  return `${prayer}_jamat` as const;
}

/**
 * Returns the maximum achievable daily points for a single waqt
 * (Fajr = 20, Dhuhr/Asr/Maghrib = 5 each, Isha = 6 including Witr).
 */
export function getWaqtMaxPoints(prayer: PrayerName): number {
  if (prayer === "fajr") return FAJR_MAX_POINTS;
  if (prayer === "isha") return ISHA_MAX_POINTS;
  return OTHER_WAQT_MAX_POINTS;
}

/**
 * Computes points earned for a single waqt based on the Rijalul-Fazr 46-point scale:
 * - Fajr: Sunnah 5 + Fard (15 jamat / 10 solo / 7 late / 5 qaza / 15 excused) = max 20
 * - Dhuhr/Asr/Maghrib: Sunnah 2 + Fard (3 jamat / 2 solo / 2 late / 1 qaza / 3 excused) = max 5
 * - Isha: Sunnah 2 + Fard (3 jamat / 2 solo / 2 late / 1 qaza / 3 excused) + Witr 1 = max 6
 * Female members receive full ontime fard points without requiring congregation (jamat).
 */
export function calculateWaqtPoints(
  prayer: PrayerName,
  log: Partial<DailyPrayerLog>,
  gender: Gender = "male"
): number {
  const status = (log[getStatusField(prayer)] ?? "pending") as PrayerStatus;
  const witrPoints =
    prayer === "isha" && Boolean(log.witr_done) && status !== "excused"
      ? WITR_POINTS
      : 0;
  if (!isPrayerDone(status)) return witrPoints;

  const rule = prayer === "fajr" ? FAJR_POINTS_RULE : OTHER_WAQT_POINTS_RULE;
  const sunnah = Boolean(log[getSunnahField(prayer)]);
  const jamat = Boolean(log[getJamatField(prayer)]);

  let fardPoints = 0;
  if (status === "ontime") {
    fardPoints =
      gender === "female" || jamat ? rule.ontimeJamat : rule.ontimeSolo;
  } else if (status === "late") {
    fardPoints = rule.late;
  } else if (status === "qaza") {
    fardPoints = rule.qaza;
  } else if (status === "excused") {
    fardPoints = rule.excused;
  }

  const sunnahPoints = sunnah && status !== "excused" ? rule.sunnah : 0;
  return fardPoints + sunnahPoints + witrPoints;
}

/**
 * Sanitizes a raw nafl_details payload so only whitelisted Nafl keys remain booleans.
 */
export function normalizeNaflDetails(raw: unknown): NaflDetailsMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const record = raw as Record<string, unknown>;
  const cleaned: NaflDetailsMap = {};
  for (const item of NAFL_SUBITEMS) {
    if (record[item.key] === true) {
      cleaned[item.key] = true;
    }
  }
  return cleaned;
}

/**
 * Returns true when either the parent Nafl prayer toggle or any Nafl sub-item is completed.
 */
export function hasAnyNaflDone(log: Partial<DailyPrayerLog>): boolean {
  if (log.nafl_prayer) return true;
  const details = log.nafl_details;
  if (!details) return false;
  return NAFL_SUBITEMS.some((item) => Boolean(details[item.key]));
}

/**
 * Computes points earned from daily extra activities (max 5):
 * Quran recitation (2) + Hadith reading (2) + Nafl prayer (1).
 */
export function calculateExtraAmalsPoints(log: Partial<DailyPrayerLog>): number {
  let total = 0;
  for (const meta of EXTRA_AMAL_METADATA) {
    const done =
      meta.key === "nafl_prayer" ? hasAnyNaflDone(log) : Boolean(log[meta.key]);
    if (done) total += meta.points;
  }
  return Math.min(EXTRA_AMALS_MAX_POINTS, total);
}

/**
 * Computes combined 5-waqt prayer points (max 41: Fajr 20 + Dhuhr/Asr/Maghrib 5*3 + Isha 6).
 */
export function calculateSalahPoints(
  log: Partial<DailyPrayerLog>,
  gender: Gender = "male"
): number {
  let total = 0;
  for (const meta of PRAYER_METADATA) {
    total += calculateWaqtPoints(meta.key, log, gender);
  }
  return total;
}

/**
 * Counts how many of the 5 waqt prayers are marked (anything other than 'pending').
 */
export function countCompletedWaqts(log: Partial<DailyPrayerLog>): number {
  let count = 0;
  for (const meta of PRAYER_METADATA) {
    const status = (log[getStatusField(meta.key)] ?? "pending") as PrayerStatus;
    if (isPrayerDone(status)) count += 1;
  }
  return count;
}

/**
 * Computes total daily campaign points out of 46 (41 for 5-waqt salah + Witr + 5 extra amals).
 */
export function calculateDailyPoints(
  log: Partial<DailyPrayerLog>,
  gender: Gender = "male"
): number {
  return Math.min(
    MAX_DAILY_POINTS,
    calculateSalahPoints(log, gender) + calculateExtraAmalsPoints(log)
  );
}

/**
 * Converts a 0..46 point score into a 0..100 percentage.
 */
export function pointsToPercent(points: number): number {
  return Math.min(
    100,
    Math.max(0, Math.round((points / MAX_DAILY_POINTS) * 100))
  );
}

/**
 * Returns true if the user recorded at least one waqt prayer, Witr, or extra amal on the day.
 */
export function isDayLogged(log: Partial<DailyPrayerLog>): boolean {
  return (
    countCompletedWaqts(log) > 0 ||
    calculateExtraAmalsPoints(log) > 0 ||
    (Boolean(log.witr_done) && log.isha_status !== "excused")
  );
}

/**
 * Computes a 0-100 percentage score derived from the 46-point Rijalul-Fazr rubric.
 */
export function calculatePrayerScore(
  log: Partial<DailyPrayerLog>,
  gender: Gender = "male"
): number {
  return pointsToPercent(calculateDailyPoints(log, gender));
}

/**
 * Enforces logical waqt state invariants:
 * - Legacy "late" statuses are normalized to "ontime" (solo, without jamat).
 * - "excused" (ওজর) is only permitted for female profiles and clears sunnah/jamat.
 * - "pending" prayers never keep stale sunnah/jamat bonuses.
 * - Only "ontime" prayers may retain a jamat flag.
 */
export function sanitizeWaqtInvariants(
  log: DailyPrayerLog,
  gender?: Gender
): DailyPrayerLog {
  const next: DailyPrayerLog = { ...log };
  for (const meta of PRAYER_METADATA) {
    const statusField = getStatusField(meta.key);
    const sunnahField = getSunnahField(meta.key);
    const jamatField = getJamatField(meta.key);
    let status = next[statusField];

    if (status === "late") {
      status = "ontime";
      next[statusField] = "ontime";
      next[jamatField] = false;
    }

    if (status === "pending") {
      next[sunnahField] = false;
      next[jamatField] = false;
    } else if (status === "excused") {
      if (gender === "male") {
        next[statusField] = "pending";
        next[sunnahField] = false;
        next[jamatField] = false;
      } else {
        next[sunnahField] = false;
        next[jamatField] = false;
        if (meta.key === "isha") {
          next.witr_done = false;
        }
      }
    } else if (status !== "ontime" || gender === "female") {
      next[jamatField] = false;
    }
  }
  return next;
}

/**
 * Hydrates a partial/legacy prayer log record with safe defaults for newly added fields.
 */
export function normalizePrayerLog(
  raw: Partial<DailyPrayerLog> | null | undefined,
  fallbackDate: string,
  gender: Gender = "male"
): DailyPrayerLog {
  const base = createEmptyPrayerLog(raw?.log_date || fallbackDate);
  const naflDetails = normalizeNaflDetails(raw?.nafl_details);
  const naflPrayer =
    Boolean(raw?.nafl_prayer) || Object.values(naflDetails).some(Boolean);
  const merged = sanitizeWaqtInvariants(
    {
      ...base,
      ...(raw ?? {}),
      quran_recitation: Boolean(raw?.quran_recitation),
      hadith_reading: Boolean(raw?.hadith_reading),
      nafl_prayer: naflPrayer,
      nafl_details: naflDetails,
      witr_done: Boolean(raw?.witr_done),
      note: typeof raw?.note === "string" ? raw.note : "",
    },
    gender
  );
  const points = calculateDailyPoints(merged, gender);
  merged.daily_points = points;
  merged.daily_score = pointsToPercent(points);
  return merged;
}

/**
 * Converts ASCII digits to Bangla numerals (০-৯).
 */
export function toBanglaNumber(value: number | string): string {
  const digits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return String(value).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

/**
 * Returns today's date in YYYY-MM-DD in Asia/Dhaka timezone.
 */
export function getLocalDateString(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

const BANGLA_MONTHS = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর",
];

const BANGLA_WEEKDAYS_FULL = [
  "রবিবার",
  "সোমবার",
  "মঙ্গলবার",
  "বুধবার",
  "বৃহস্পতিবার",
  "শুক্রবার",
  "শনিবার",
];

const BANGLA_WEEKDAYS_SHORT = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"];

/**
 * Formats a YYYY-MM-DD string into Bangla day & date label.
 */
export function formatBanglaDateHeader(
  dateStr: string,
  todayStr?: string
): {
  weekdayBn: string;
  dateBn: string;
  isToday: boolean;
} {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return { weekdayBn: "", dateBn: "", isToday: false };
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const weekdayBn = BANGLA_WEEKDAYS_FULL[dt.getUTCDay()] ?? "";
  const monthBn = BANGLA_MONTHS[m - 1] ?? "";
  return {
    weekdayBn,
    dateBn: `${toBanglaNumber(d)} ${monthBn} ${toBanglaNumber(y)}`,
    isToday: todayStr ? dateStr === todayStr : false,
  };
}

/**
 * Converts a YYYY-MM-DD date into a Bangla Hijri (Umm al-Qura) label,
 * e.g. "২১ জমাদিউস সানি ১৪৪৮ হি.". Returns "" when Intl cannot help.
 */
export function formatBanglaHijriDate(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return "";
  }
  const [y, m, d] = dateStr.split("-").map(Number);

  try {
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const parts = new Intl.DateTimeFormat("bn-u-ca-islamic-umalqura", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).formatToParts(dt);

    const pick = (type: string) =>
      parts.find((part) => part.type === type)?.value.trim() ?? "";

    const day = pick("day");
    const month = pick("month");
    const year = pick("year");

    if (!day || !month || !year) return "";

    return `${toBanglaNumber(day)} ${month} ${toBanglaNumber(year)} হি.`;
  } catch {
    return "";
  }
}

export const MAX_HISTORY_MONTHS = 3;

export function formatBanglaMonthYear(monthStr: string): string {
  const [y, m] = monthStr.split("-").map(Number);
  return `${BANGLA_MONTHS[m - 1] ?? ""} ${toBanglaNumber(y)}`;
}

/**
 * Shifts a YYYY-MM month string by `delta` months using UTC calendar arithmetic.
 */
export function shiftMonthString(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1, 12, 0, 0));
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  return `${yyyy}-${mm}`;
}

/**
 * Returns the inclusive [minMonth, maxMonth] YYYY-MM window allowed for analytics
 * (no future months, and at most `maxBackMonths` into the past).
 */
export function getAllowedMonthRange(
  currentMonth: string,
  maxBackMonths = MAX_HISTORY_MONTHS
): { minMonth: string; maxMonth: string } {
  return {
    minMonth: shiftMonthString(currentMonth, -Math.max(0, maxBackMonths)),
    maxMonth: currentMonth,
  };
}

/**
 * Clamps a user-supplied month parameter into the allowed [minMonth, currentMonth] window.
 */
export function clampValidMonth(
  rawMonth: string | null | undefined,
  currentMonth: string,
  maxBackMonths = MAX_HISTORY_MONTHS
): string {
  if (!rawMonth || !/^\d{4}-(0[1-9]|1[0-2])$/.test(rawMonth)) {
    return currentMonth;
  }
  const { minMonth, maxMonth } = getAllowedMonthRange(
    currentMonth,
    maxBackMonths
  );
  if (rawMonth > maxMonth) return maxMonth;
  if (rawMonth < minMonth) return minMonth;
  return rawMonth;
}

/**
 * Returns 7 consecutive days ending on `endDateStr` (default today) for the header strip.
 */
export function getSevenDayStrip(endDateStr: string): Array<{
  date: string;
  dayShortBn: string;
  dayNumBn: string;
}> {
  const [y, m, d] = endDateStr.split("-").map(Number);
  const base = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const result = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const dt = new Date(base);
    dt.setUTCDate(base.getUTCDate() + offset);
    const yyyy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(dt.getUTCDate()).padStart(2, "0");
    result.push({
      date: `${yyyy}-${mm}-${dd}`,
      dayShortBn: BANGLA_WEEKDAYS_SHORT[dt.getUTCDay()] ?? "",
      dayNumBn: toBanglaNumber(dt.getUTCDate()),
    });
  }
  return result;
}

export function getHeatmapClassByCount(completedCount: number): string {
  if (completedCount <= 0) return "bg-stone-100 text-stone-500 border-stone-200";
  if (completedCount === 1) return "bg-emerald-100 text-emerald-900 border-emerald-200";
  if (completedCount === 2) return "bg-emerald-200 text-emerald-900 border-emerald-300";
  if (completedCount === 3) return "bg-emerald-300 text-emerald-950 border-emerald-400";
  if (completedCount === 4) return "bg-emerald-500 text-white border-emerald-600";
  return "bg-emerald-700 text-white border-emerald-800";
}
