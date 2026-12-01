import { PRAYER_METADATA, PRAYER_STATUS_LABELS } from "@/types/amal";
import type { DailyPrayerLog, PrayerName, PrayerStatus } from "@/types/amal";

export function isPrayerDone(status: PrayerStatus): boolean {
  return status !== "pending";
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
 * Computes a 0-100 daily score across the 5 waqts:
 * Up to 14 pts per fard + 3 pts for jamat + 3 pts for sunnah = 20 pts per waqt * 5 = 100.
 */
export function calculatePrayerScore(log: Partial<DailyPrayerLog>): number {
  let total = 0;
  for (const meta of PRAYER_METADATA) {
    const status = (log[getStatusField(meta.key)] ?? "pending") as PrayerStatus;
    const sunnah = Boolean(log[getSunnahField(meta.key)]);
    const jamat = Boolean(log[getJamatField(meta.key)]);

    total += PRAYER_STATUS_LABELS[status]?.points ?? 0;
    if (isPrayerDone(status)) {
      if (jamat) total += 3;
      if (sunnah) total += 3;
    }
  }
  return Math.min(100, total);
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

export function formatBanglaMonthYear(monthStr: string): string {
  const [y, m] = monthStr.split("-").map(Number);
  return `${BANGLA_MONTHS[m - 1] ?? ""} ${toBanglaNumber(y)}`;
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
