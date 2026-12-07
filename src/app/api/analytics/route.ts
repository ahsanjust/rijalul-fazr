import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { DEFAULT_CAMPAIGN_DAYS } from "@/lib/campaign";
import { getCampaignSettingsServer } from "@/lib/campaignServer";
import { getAmalDateString } from "@/lib/prayerTimes";
import {
  calculateDailyPoints,
  calculateExtraAmalsPoints,
  calculateSalahPoints,
  calculateWaqtPoints,
  clampValidMonth,
  computeFajrStreakStats,
  countCompletedWaqts,
  getStatusField,
  getJamatField,
  hasAnyNaflDone,
  isDayLogged,
  isFajrStreakStatus,
  isPrayerDone,
  pointsToPercent,
  sanitizeWaqtInvariants,
} from "@/lib/scoring";
import {
  CategoryProgressStat,
  DailyPrayerLog,
  EXTRA_AMAL_METADATA,
  ExtraAmalKey,
  FAJR_MAX_POINTS,
  Gender,
  MonthlyProgressAnalytics,
  PRAYER_METADATA,
  PrayerName,
  PrayerStatus,
  SALAH_MAX_POINTS,
  WaqtProgressStat,
} from "@/types/amal";

export interface AnalyticsDayDetail {
  date: string;
  points: number;
  score: number;
  completedCount: number;
  fajrPoints?: number;
  fourPoints?: number;
  extraPoints?: number;
  hasNote?: boolean;
  jamats?: Record<PrayerName, boolean>;
  statuses: Record<PrayerName, PrayerStatus>;
  extras: Record<ExtraAmalKey, boolean>;
}

export interface FajrHistoryEntry {
  status: PrayerStatus;
  sunnah: boolean;
  jamat: boolean;
  points: number;
}

export interface AnalyticsApiResponse extends MonthlyProgressAnalytics {
  todayStr: string;
  joinDate?: string | null;
  fajrCompletedInWindow: number;
  dayDetails: Record<string, AnalyticsDayDetail>;
  fajrHistory?: Record<string, FajrHistoryEntry>;
  recentSevenDetails?: Record<string, AnalyticsDayDetail>;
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
  const todayStr = getAmalDateString();
  const defaultMonth = todayStr.slice(0, 7);
  const monthParam = request.nextUrl.searchParams.get("month");
  const monthMatch = clampValidMonth(monthParam, defaultMonth);

  const [yearNum, monthNum] = monthMatch.split("-").map(Number);
  const allDatesInMonth = getDaysInMonth(yearNum, monthNum - 1);

  const emptyWaqtStats: WaqtProgressStat[] = PRAYER_METADATA.map((m) => ({
    key: m.key,
    labelBn: m.labelBn,
    totalDays: 0,
    completedDays: 0,
    jamatDays: 0,
    ontimeDays: 0,
    completionPercent: 0,
    jamatPercent: 0,
    ontimePercent: 0,
  }));

  const emptyCategoryStats: CategoryProgressStat[] = [
    {
      key: "salah",
      labelBn: "৫ ওয়াক্ত নামাজ",
      subtitleBn: "মোট ৪১ পয়েন্টের মধ্যে",
      averagePoints: 0,
      maxPoints: SALAH_MAX_POINTS,
      completedDays: 0,
      totalDays: 0,
      percent: 0,
    },
    {
      key: "fajr",
      labelBn: "ফজর (ক্যাম্পেইন)",
      subtitleBn: "মোট ২০ পয়েন্টের মধ্যে",
      averagePoints: 0,
      maxPoints: FAJR_MAX_POINTS,
      completedDays: 0,
      totalDays: 0,
      percent: 0,
    },
    ...EXTRA_AMAL_METADATA.map((meta) => ({
      key: meta.key,
      labelBn: meta.labelBn,
      subtitleBn: `প্রতিদিন ${meta.points} পয়েন্ট`,
      completedDays: 0,
      totalDays: 0,
      percent: 0,
    })),
  ];

  const emptyResponse: AnalyticsApiResponse = {
    month: monthMatch,
    gender: "male",
    monthlyAveragePoints: 0,
    monthlyAveragePercent: 0,
    monthlyTotalPoints: 0,
    monthlyQazaCount: 0,
    fullDaysCount: 0,
    currentFajrStreak: 0,
    bestFajrStreak: 0,
    loggedDaysCount: 0,
    fajrGoalDays: DEFAULT_CAMPAIGN_DAYS,
    days: allDatesInMonth.map((date) => ({
      date,
      completedCount: 0,
      points: 0,
      score: 0,
      fajrDone: false,
    })),
    recentSevenDays: Array.from({ length: 7 }, (_, i) => ({
      date: addDays(todayStr, -(6 - i)),
      completedCount: 0,
      points: 0,
      score: 0,
      fajrDone: false,
    })),
    waqtStats: emptyWaqtStats,
    categoryStats: emptyCategoryStats,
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

  // Admin-configured campaign duration is the official campaign goal.
  const [profileRes, campaign] = await Promise.all([
    supabase
      .from("profiles")
      .select("gender, fajr_goal_days, created_at")
      .eq("id", user.id)
      .maybeSingle(),
    getCampaignSettingsServer(),
  ]);

  const gender: Gender =
    profileRes.data?.gender === "female" ? "female" : "male";
  const joinDate =
    typeof profileRes.data?.created_at === "string"
      ? profileRes.data.created_at.slice(0, 10)
      : null;
  const fajrGoalDays = campaign.campaignDays;

  // Streaks need at least 120 days of history; longer goals reach further back.
  const streakLookbackDays = Math.max(120, fajrGoalDays);
  const streakLookbackStart = addDays(todayStr, -(streakLookbackDays - 1));
  const sevenDayStart = addDays(todayStr, -6);

  const [monthLogsRes, streakLogsRes, recentSevenRes] = await Promise.all([
    supabase
      .from("prayer_logs")
      .select("*")
      .eq("user_id", user.id)
      .gte("log_date", monthStart)
      .lte("log_date", monthEnd)
      .order("log_date", { ascending: true }),
    supabase
      .from("prayer_logs")
      .select("log_date, fajr_status, fajr_sunnah, fajr_jamat")
      .eq("user_id", user.id)
      .gte("log_date", streakLookbackStart)
      .lte("log_date", todayStr)
      .order("log_date", { ascending: true }),
    supabase
      .from("prayer_logs")
      .select("*")
      .eq("user_id", user.id)
      .gte("log_date", sevenDayStart)
      .lte("log_date", todayStr)
      .order("log_date", { ascending: true }),
  ]);
  const monthLogs = ((monthLogsRes.data ?? []) as DailyPrayerLog[]).map((row) =>
    sanitizeWaqtInvariants(row, gender)
  );
  const logByDate = new Map<string, DailyPrayerLog>();
  for (const row of monthLogs) {
    logByDate.set(row.log_date, row);
  }

  const dayDetails: Record<string, AnalyticsDayDetail> = {};
  let pointsSum = 0;
  let scoreSum = 0;
  let salahPointsSum = 0;
  let fajrPointsSum = 0;
  let fajrCompletedDays = 0;
  let fullDaysCount = 0;
  let loggedDaysCount = 0;
  let monthlyQazaCount = 0;
  const extraCounts: Record<ExtraAmalKey, number> = {
    quran_recitation: 0,
    hadith_reading: 0,
    nafl_prayer: 0,
  };

  const days = allDatesInMonth.map((date) => {
    const row = logByDate.get(date);
    if (!row) {
      return { date, completedCount: 0, points: 0, score: 0, fajrDone: false };
    }
    const completedCount = countCompletedWaqts(row);
    // Recompute dynamically using the 46-point scale so older logs stay consistent.
    const points = calculateDailyPoints(row, gender);
    const score = pointsToPercent(points);
    const logged = isDayLogged(row);
    const naflDone = hasAnyNaflDone(row);

    if (logged) {
      loggedDaysCount += 1;
      pointsSum += points;
      scoreSum += score;
      salahPointsSum += calculateSalahPoints(row, gender);
      fajrPointsSum += calculateWaqtPoints("fajr", row, gender);
      if (isFajrStreakStatus(row.fajr_status)) fajrCompletedDays += 1;
      for (const meta of PRAYER_METADATA) {
        if (row[getStatusField(meta.key)] === "qaza") {
          monthlyQazaCount += 1;
        }
      }
      if (row.quran_recitation) extraCounts.quran_recitation += 1;
      if (row.hadith_reading) extraCounts.hadith_reading += 1;
      if (naflDone) extraCounts.nafl_prayer += 1;
    }
    if (completedCount === 5) {
      fullDaysCount += 1;
    }
    const fajrPts = calculateWaqtPoints("fajr", row, gender);
    const salahPts = calculateSalahPoints(row, gender);
    const extraPts = calculateExtraAmalsPoints(row);
    dayDetails[date] = {
      date,
      points,
      score,
      completedCount,
      fajrPoints: fajrPts,
      fourPoints: Math.max(0, salahPts - fajrPts),
      extraPoints: extraPts,
      hasNote: Boolean(row.note && row.note.trim()),
      jamats: {
        fajr: Boolean(row.fajr_jamat),
        dhuhr: Boolean(row.dhuhr_jamat),
        asr: Boolean(row.asr_jamat),
        maghrib: Boolean(row.maghrib_jamat),
        isha: Boolean(row.isha_jamat),
      },
      statuses: {
        fajr: row.fajr_status,
        dhuhr: row.dhuhr_status,
        asr: row.asr_status,
        maghrib: row.maghrib_status,
        isha: row.isha_status,
      },
      extras: {
        quran_recitation: Boolean(row.quran_recitation),
        hadith_reading: Boolean(row.hadith_reading),
        nafl_prayer: naflDone,
      },
    };
    return {
      date,
      completedCount,
      points,
      score,
      fajrDone: isFajrStreakStatus(row.fajr_status),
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
  const monthlyAveragePoints =
    loggedDaysCount > 0 ? Math.round((pointsSum / loggedDaysCount) * 10) / 10 : 0;
  const monthlyAveragePercent =
    loggedDaysCount > 0 ? Math.round(scoreSum / loggedDaysCount) : 0;

  const avgSalahPoints =
    loggedDaysCount > 0
      ? Math.round((salahPointsSum / loggedDaysCount) * 10) / 10
      : 0;
  const avgFajrPoints =
    loggedDaysCount > 0
      ? Math.round((fajrPointsSum / loggedDaysCount) * 10) / 10
      : 0;

  const categoryStats: CategoryProgressStat[] = [
    {
      key: "salah",
      labelBn: "৫ ওয়াক্ত নামাজ",
      subtitleBn: "গড় পয়েন্ট (সর্বোচ্চ ৪১)",
      averagePoints: avgSalahPoints,
      maxPoints: SALAH_MAX_POINTS,
      completedDays: fullDaysCount,
      totalDays: loggedDaysCount,
      percent:
        loggedDaysCount > 0
          ? Math.round((avgSalahPoints / SALAH_MAX_POINTS) * 100)
          : 0,
    },
    {
      key: "fajr",
      labelBn: "ফজর (ক্যাম্পেইন)",
      subtitleBn: "গড় পয়েন্ট (সর্বোচ্চ ২০)",
      averagePoints: avgFajrPoints,
      maxPoints: FAJR_MAX_POINTS,
      completedDays: fajrCompletedDays,
      totalDays: loggedDaysCount,
      percent:
        loggedDaysCount > 0
          ? Math.round((avgFajrPoints / FAJR_MAX_POINTS) * 100)
          : 0,
    },
    ...EXTRA_AMAL_METADATA.map((meta) => {
      const doneDays = extraCounts[meta.key];
      return {
        key: meta.key,
        labelBn: meta.labelBn,
        subtitleBn: `প্রতিদিন ${meta.points} পয়েন্ট`,
        completedDays: doneDays,
        totalDays: loggedDaysCount,
        percent:
          loggedDaysCount > 0 ? Math.round((doneDays / divisorForWaqt) * 100) : 0,
      };
    }),
  ];

  const waqtStats: WaqtProgressStat[] = PRAYER_METADATA.map((meta) => {
    let completedDays = 0;
    let jamatDays = 0;
    let ontimeDays = 0;
    for (const row of monthLogs) {
      const status = row[getStatusField(meta.key)] as PrayerStatus;
      const jamat =
        gender !== "female" &&
        status === "ontime" &&
        Boolean(row[getJamatField(meta.key)]);
      if (isPrayerDone(status)) {
        completedDays += 1;
        if (jamat) jamatDays += 1;
        if (
          status === "ontime" ||
          status === "late" ||
          (gender === "female" && status === "excused")
        ) {
          ontimeDays += 1;
        }
      }
    }
    const totalDays = loggedDaysCount > 0 ? loggedDaysCount : elapsedDays;
    return {
      key: meta.key,
      labelBn: meta.labelBn,
      totalDays,
      completedDays,
      jamatDays,
      ontimeDays,
      completionPercent:
        totalDays > 0 ? Math.round((completedDays / divisorForWaqt) * 100) : 0,
      jamatPercent:
        totalDays > 0 ? Math.round((jamatDays / divisorForWaqt) * 100) : 0,
      ontimePercent:
        totalDays > 0 ? Math.round((ontimeDays / divisorForWaqt) * 100) : 0,
    };
  });

  // Compute current & best Fajr streak + 120d Fajr bead history
  const fajrDoneDates = new Set<string>();
  const fajrStatusByDate = new Map<string, PrayerStatus>();
  const fajrHistory: Record<string, FajrHistoryEntry> = {};
  for (const row of streakLogsRes.data ?? []) {
    const rawStatus = row.fajr_status as PrayerStatus;
    const status: PrayerStatus =
      gender === "male" && rawStatus === "excused"
        ? "pending"
        : rawStatus === "late"
          ? "ontime"
          : rawStatus;
    const sunnah =
      status === "excused"
        ? false
        : Boolean((row as { fajr_sunnah?: boolean }).fajr_sunnah);
    const jamat =
      gender !== "female" &&
      status === "ontime" &&
      Boolean((row as { fajr_jamat?: boolean }).fajr_jamat);
    fajrStatusByDate.set(row.log_date, status);
    fajrHistory[row.log_date] = {
      status,
      sunnah,
      jamat,
      points: calculateWaqtPoints(
        "fajr",
        { fajr_status: status, fajr_sunnah: sunnah, fajr_jamat: jamat },
        gender
      ),
    };
    if (isFajrStreakStatus(status)) {
      fajrDoneDates.add(row.log_date);
    }
  }

  const { currentFajrStreak, bestFajrStreak } = computeFajrStreakStats({
    todayStr,
    gender,
    statusByDate: fajrStatusByDate,
    lookbackDays: streakLookbackDays - 1,
  });

  // On-time/Jamat Fajr days completed inside the campaign window (today and the days before).
  let fajrCompletedInWindow = 0;
  for (let offset = 0; offset < fajrGoalDays; offset += 1) {
    if (fajrDoneDates.has(addDays(todayStr, -offset))) {
      fajrCompletedInWindow += 1;
    }
  }

  const recentByDate = new Map<string, DailyPrayerLog>();
  for (const rawRow of (recentSevenRes.data ?? []) as DailyPrayerLog[]) {
    const row = sanitizeWaqtInvariants(rawRow, gender);
    recentByDate.set(row.log_date, row);
  }
  const recentSevenDetails: Record<string, AnalyticsDayDetail> = {};
  const recentSevenDays = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(todayStr, -(6 - i));
    const row = recentByDate.get(date);
    if (!row) {
      return { date, completedCount: 0, points: 0, score: 0, fajrDone: false };
    }
    const points = calculateDailyPoints(row, gender);
    const completedCount = countCompletedWaqts(row);
    const score = pointsToPercent(points);
    const fajrPts = calculateWaqtPoints("fajr", row, gender);
    const salahPts = calculateSalahPoints(row, gender);
    const extraPts = calculateExtraAmalsPoints(row);
    recentSevenDetails[date] = {
      date,
      points,
      score,
      completedCount,
      fajrPoints: fajrPts,
      fourPoints: Math.max(0, salahPts - fajrPts),
      extraPoints: extraPts,
      hasNote: Boolean(row.note && row.note.trim()),
      jamats: {
        fajr: Boolean(row.fajr_jamat),
        dhuhr: Boolean(row.dhuhr_jamat),
        asr: Boolean(row.asr_jamat),
        maghrib: Boolean(row.maghrib_jamat),
        isha: Boolean(row.isha_jamat),
      },
      statuses: {
        fajr: row.fajr_status,
        dhuhr: row.dhuhr_status,
        asr: row.asr_status,
        maghrib: row.maghrib_status,
        isha: row.isha_status,
      },
      extras: {
        quran_recitation: Boolean(row.quran_recitation),
        hadith_reading: Boolean(row.hadith_reading),
        nafl_prayer: hasAnyNaflDone(row),
      },
    };
    return {
      date,
      completedCount,
      points,
      score,
      fajrDone: isFajrStreakStatus(row.fajr_status),
    };
  });

  const responsePayload: AnalyticsApiResponse = {
    month: monthMatch,
    gender,
    monthlyAveragePoints,
    monthlyAveragePercent,
    monthlyTotalPoints: pointsSum,
    monthlyQazaCount,
    fullDaysCount,
    currentFajrStreak,
    bestFajrStreak,
    loggedDaysCount,
    fajrGoalDays,
    days,
    recentSevenDays,
    waqtStats,
    categoryStats,
    todayStr,
    joinDate,
    fajrCompletedInWindow,
    dayDetails,
    fajrHistory,
    recentSevenDetails,
  };

  return NextResponse.json(responsePayload);
}
