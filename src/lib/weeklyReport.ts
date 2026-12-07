import type { AnalyticsDayDetail } from "@/app/api/analytics/route";
import { isFajrStreakStatus, toBanglaNumber } from "@/lib/scoring";
import { MAX_DAILY_POINTS, type MonthlyProgressAnalytics } from "@/types/amal";

export interface WeeklyWindowStats {
  daysInWindow: number;
  loggedDays: number;
  fajrDays: number;
  fullDays: number;
  totalPoints: number;
  avgPoints: number;
}

export interface WeeklyReportSummary {
  current: WeeklyWindowStats;
  previous: WeeklyWindowStats;
  hasPreviousComparison: boolean;
  fajrDelta: number;
  avgPointsDelta: number;
  headlineBn: string;
  subtextBn: string;
}

function shiftDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function summarizeWindow(
  dayList: MonthlyProgressAnalytics["days"],
  dayDetails: Record<string, AnalyticsDayDetail> | undefined
): WeeklyWindowStats {
  let loggedDays = 0;
  let fajrDays = 0;
  let fullDays = 0;
  let totalPoints = 0;

  for (const day of dayList) {
    if (day.points > 0 || day.completedCount > 0) {
      loggedDays += 1;
    }
    if (day.completedCount === 5) {
      fullDays += 1;
    }
    totalPoints += day.points;

    const detail = dayDetails?.[day.date];
    if (
      detail
        ? isFajrStreakStatus(detail.statuses.fajr)
        : day.fajrDone
    ) {
      fajrDays += 1;
    }
  }

  const daysInWindow = dayList.length;
  const avgPoints =
    loggedDays > 0
      ? Math.round(totalPoints / loggedDays)
      : 0;

  return {
    daysInWindow,
    loggedDays,
    fajrDays,
    fullDays,
    totalPoints,
    avgPoints,
  };
}

/**
 * Computes a 7-day weekly summary and compares it against the preceding 7 days
 * within the loaded monthly dataset.
 */
export function computeWeeklyReport(
  days: MonthlyProgressAnalytics["days"],
  dayDetails: Record<string, AnalyticsDayDetail> | undefined,
  anchorDateStr: string
): WeeklyReportSummary | null {
  if (!days || days.length === 0) return null;

  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const lastDayInMonth = sorted[sorted.length - 1].date;
  const effectiveAnchor =
    anchorDateStr && anchorDateStr <= lastDayInMonth
      ? anchorDateStr
      : lastDayInMonth;

  const curStart = shiftDate(effectiveAnchor, -6);
  const prevEnd = shiftDate(effectiveAnchor, -7);
  const prevStart = shiftDate(effectiveAnchor, -13);

  const currentDays = sorted.filter(
    (d) => d.date >= curStart && d.date <= effectiveAnchor
  );
  if (currentDays.length === 0) return null;

  const previousDays = sorted.filter(
    (d) => d.date >= prevStart && d.date <= prevEnd
  );

  const current = summarizeWindow(currentDays, dayDetails);
  const previous = summarizeWindow(previousDays, dayDetails);
  const hasPreviousComparison =
    previous.daysInWindow >= 7 && previous.loggedDays > 0;

  const fajrDelta = current.fajrDays - previous.fajrDays;
  const avgPointsDelta = current.avgPoints - previous.avgPoints;

  let headlineBn = "এই সপ্তাহের হিসাব শুরু করুন";
  let subtextBn = `গত ${toBanglaNumber(current.daysInWindow)} দিনে ${toBanglaNumber(
    current.fajrDays
  )} দিন ফজর আদায় হয়েছে।`;

  if (current.fajrDays === 7) {
    headlineBn = "মাশাআল্লাহ! টানা ৭ দিনই ফজর সম্পন্ন";
    subtextBn = `গড়ে প্রতিদিন ${toBanglaNumber(current.avgPoints)}/${toBanglaNumber(
      MAX_DAILY_POINTS
    )} পয়েন্ট অর্জিত হয়েছে।`;
  } else if (hasPreviousComparison && fajrDelta > 0) {
    headlineBn = `আগের সপ্তাহের চেয়ে +${toBanglaNumber(fajrDelta)} দিন বেশি ফজর`;
    subtextBn = `এই সপ্তাহে মোট ${toBanglaNumber(
      current.totalPoints
    )} পয়েন্ট (গড় ${toBanglaNumber(current.avgPoints)}/${toBanglaNumber(
      MAX_DAILY_POINTS
    )})।`;
  } else if (hasPreviousComparison && avgPointsDelta > 0) {
    headlineBn = `আগের সপ্তাহের চেয়ে +${toBanglaNumber(
      avgPointsDelta
    )} গড় পয়েন্ট বেড়েছে`;
    subtextBn = `গত ${toBanglaNumber(
      current.daysInWindow
    )} দিনে ${toBanglaNumber(current.fullDays)} দিন পূর্ণ ৫ ওয়াক্ত আদায় হয়েছে।`;
  } else if (current.loggedDays > 0) {
    headlineBn = `গত ${toBanglaNumber(current.daysInWindow)} দিনে ${toBanglaNumber(
      current.fajrDays
    )} দিন ফজর`;
    subtextBn = `মোট ${toBanglaNumber(
      current.totalPoints
    )} পয়েন্ট · পূর্ণ ৫ ওয়াক্ত ${toBanglaNumber(current.fullDays)} দিন।`;
  }

  return {
    current,
    previous,
    hasPreviousComparison,
    fajrDelta,
    avgPointsDelta,
    headlineBn,
    subtextBn,
  };
}
