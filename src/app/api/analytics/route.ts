import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  calculatePrayerScore,
  countCompletedWaqts,
  getLocalDateString,
  getStatusField,
  getJamatField,
  isPrayerDone,
} from "@/lib/scoring";
import {
  DailyPrayerLog,
  MonthlyProgressAnalytics,
  PRAYER_METADATA,
  PrayerName,
  PrayerStatus,
  WaqtProgressStat,
} from "@/types/amal";

export interface AnalyticsDayDetail {
  date: string;
  score: number;
  completedCount: number;
  statuses: Record<PrayerName, PrayerStatus>;
}

export interface AnalyticsApiResponse extends MonthlyProgressAnalytics {
  todayStr: string;
  fajrCompletedInWindow: number;
  dayDetails: Record<string, AnalyticsDayDetail>;
}

function getDaysInMonth(year: number, monthIndexZero: number): string[] {
  const days: string[] = [];
  const dt = new Date(Date.UTC(year, monthIndexZero, 1, 12, 0, 0));
  while (dt.getUTCMonth() === monthIndexZero) {
    const yyyy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(dt.getUTCDate()).padStart(2, "0");
    days.push(`${yyyy}-${mm}-${dd}`);
    dt.setUTCDate(dt.getUTCDate() + 1);
  }
  return days;
}

function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + delta);
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export async function GET(request: NextRequest) {
  const todayStr = getLocalDateString();
  const defaultMonth = todayStr.slice(0, 7);
  const monthParam = request.nextUrl.searchParams.get("month");
  // Only YYYY-MM with months 01..12 are accepted; anything else falls back.
  const monthMatch =
    monthParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam)
      ? monthParam
      : defaultMonth;

  const [yearNum, monthNum] = monthMatch.split("-").map(Number);
  const allDatesInMonth = getDaysInMonth(yearNum, monthNum - 1);

  const emptyWaqtStats: WaqtProgressStat[] = PRAYER_METADATA.map((m) => ({
    key: m.key,
    labelBn: m.labelBn,
    totalDays: 0,
    completedDays: 0,
    jamatDays: 0,
    completionPercent: 0,
    jamatPercent: 0,
  }));

  const emptyResponse: AnalyticsApiResponse = {
    month: monthMatch,
    monthlyAveragePercent: 0,
    fullDaysCount: 0,
    currentFajrStreak: 0,
    bestFajrStreak: 0,
    loggedDaysCount: 0,
    fajrGoalDays: 40,
    days: allDatesInMonth.map((date) => ({
      date,
      completedCount: 0,
      score: 0,
      fajrDone: false,
    })),
    waqtStats: emptyWaqtStats,
    todayStr,
    fajrCompletedInWindow: 0,
    dayDetails: {},
  };

  if (!isSupabaseConfigured()) {
    return NextResponse.json(emptyResponse);
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(emptyResponse);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const monthStart = `${monthMatch}-01`;
  const monthEnd = allDatesInMonth[allDatesInMonth.length - 1];

  // The goal decides how far back the campaign window must reach, so the
  // profile is read before the log queries.
  const profileRes = await supabase
    .from("profiles")
    .select("fajr_goal_days")
    .eq("id", user.id)
    .maybeSingle();

  const rawGoalDays = Number(profileRes.data?.fajr_goal_days);
  const fajrGoalDays =
    Number.isFinite(rawGoalDays) && rawGoalDays >= 1 && rawGoalDays <= 365
      ? Math.floor(rawGoalDays)
      : 40;

  // Streaks need at least 120 days of history; longer goals reach further back.
  const streakLookbackDays = Math.max(120, fajrGoalDays);
  const streakLookbackStart = addDays(todayStr, -(streakLookbackDays - 1));

  const [monthLogsRes, streakLogsRes] = await Promise.all([
    supabase
      .from("prayer_logs")
      .select("*")
      .eq("user_id", user.id)
      .gte("log_date", monthStart)
      .lte("log_date", monthEnd)
      .order("log_date", { ascending: true }),
    supabase
      .from("prayer_logs")
      .select("log_date, fajr_status")
      .eq("user_id", user.id)
      .gte("log_date", streakLookbackStart)
      .lte("log_date", todayStr)
      .order("log_date", { ascending: true }),
  ]);
  const monthLogs = (monthLogsRes.data ?? []) as DailyPrayerLog[];
  const logByDate = new Map<string, DailyPrayerLog>();
  for (const row of monthLogs) {
    logByDate.set(row.log_date, row);
  }

  const dayDetails: Record<string, AnalyticsDayDetail> = {};
  let scoreSum = 0;
  let fullDaysCount = 0;
  let loggedDaysCount = 0;

  const days = allDatesInMonth.map((date) => {
    const row = logByDate.get(date);
    if (!row) {
      return { date, completedCount: 0, score: 0, fajrDone: false };
    }
    const completedCount = countCompletedWaqts(row);
    // Recompute instead of trusting a stored score that may predate scoring fixes.
    const score = calculatePrayerScore(row);
    if (completedCount > 0) {
      loggedDaysCount += 1;
      scoreSum += score;
    }
    if (completedCount === 5) {
      fullDaysCount += 1;
    }
    dayDetails[date] = {
      date,
      score,
      completedCount,
      statuses: {
        fajr: row.fajr_status,
        dhuhr: row.dhuhr_status,
        asr: row.asr_status,
        maghrib: row.maghrib_status,
        isha: row.isha_status,
      },
    };
    return {
      date,
      completedCount,
      score,
      fajrDone: isPrayerDone(row.fajr_status),
    };
  });

  // Elapsed days in selected month up to today (or full month if past month)
  const isCurrentMonth = monthMatch === defaultMonth;
  const isFutureMonth = monthMatch > defaultMonth;
  const elapsedDays = isFutureMonth
    ? 0
    : isCurrentMonth
      ? Number(todayStr.slice(8, 10))
      : allDatesInMonth.length;

  const divisorForWaqt = Math.max(1, loggedDaysCount || elapsedDays);
  const monthlyAveragePercent =
    loggedDaysCount > 0 ? Math.round(scoreSum / loggedDaysCount) : 0;

  const waqtStats: WaqtProgressStat[] = PRAYER_METADATA.map((meta) => {
    let completedDays = 0;
    let jamatDays = 0;
    for (const row of monthLogs) {
      const status = row[getStatusField(meta.key)] as PrayerStatus;
      const jamat = Boolean(row[getJamatField(meta.key)]);
      if (isPrayerDone(status)) {
        completedDays += 1;
        if (jamat) jamatDays += 1;
      }
    }
    const totalDays = loggedDaysCount > 0 ? loggedDaysCount : elapsedDays;
    return {
      key: meta.key,
      labelBn: meta.labelBn,
      totalDays,
      completedDays,
      jamatDays,
      completionPercent:
        totalDays > 0 ? Math.round((completedDays / divisorForWaqt) * 100) : 0,
      jamatPercent:
        totalDays > 0 ? Math.round((jamatDays / divisorForWaqt) * 100) : 0,
    };
  });

  // Compute current & best Fajr streak from lookback logs
  const fajrDoneDates = new Set<string>();
  for (const row of streakLogsRes.data ?? []) {
    if (isPrayerDone(row.fajr_status as PrayerStatus)) {
      fajrDoneDates.add(row.log_date);
    }
  }

  let currentFajrStreak = 0;
  let cursor = fajrDoneDates.has(todayStr) ? todayStr : addDays(todayStr, -1);
  while (fajrDoneDates.has(cursor)) {
    currentFajrStreak += 1;
    cursor = addDays(cursor, -1);
  }

  // Fajr days completed inside the campaign window (today and the days before).
  let fajrCompletedInWindow = 0;
  for (let offset = 0; offset < fajrGoalDays; offset += 1) {
    if (fajrDoneDates.has(addDays(todayStr, -offset))) {
      fajrCompletedInWindow += 1;
    }
  }

  let bestFajrStreak = 0;
  let running = 0;
  for (let i = streakLookbackDays - 1; i >= 0; i -= 1) {
    const d = addDays(todayStr, -i);
    if (fajrDoneDates.has(d)) {
      running += 1;
      if (running > bestFajrStreak) bestFajrStreak = running;
    } else {
      running = 0;
    }
  }

  const responsePayload: AnalyticsApiResponse = {
    month: monthMatch,
    monthlyAveragePercent,
    fullDaysCount,
    currentFajrStreak,
    bestFajrStreak,
    loggedDaysCount,
    fajrGoalDays,
    days,
    waqtStats,
    todayStr,
    fajrCompletedInWindow,
    dayDetails,
  };

  return NextResponse.json(responsePayload);
}
