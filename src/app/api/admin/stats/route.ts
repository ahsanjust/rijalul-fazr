import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  createServiceAdminClient,
  verifyAdminSession,
} from "@/lib/supabase/admin";
import { getAmalDateString } from "@/lib/prayerTimes";
import {
  calculateDailyPoints,
  calculateWaqtPoints,
  clampValidMonth,
  computeFajrStreakStats,
  countCompletedWaqts,
  getJamatField,
  getStatusField,
  hasAnyNaflDone,
  isDayLogged,
  isFajrStreakStatus,
  isPrayerDone,
  pointsToPercent,
  sanitizeWaqtInvariants,
} from "@/lib/scoring";
import {
  AdminOverviewResponse,
  AdminUserDayLog,
  AdminUserStat,
  CategoryProgressStat,
  DailyPrayerLog,
  EXTRA_AMAL_METADATA,
  ExtraAmalKey,
  Gender,
  PRAYER_METADATA,
  PrayerName,
  PrayerStatus,
  UserProfile,
  WaqtProgressStat,
} from "@/types/amal";

function getMonthBounds(monthStr: string) {
  const [y, m] = monthStr.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    start: `${monthStr}-01`,
    end: `${monthStr}-${String(lastDay).padStart(2, "0")}`,
    daysInMonth: lastDay,
  };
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
  const month = clampValidMonth(
    request.nextUrl.searchParams.get("month"),
    defaultMonth
  );

  if (!isSupabaseConfigured()) {
    const empty: AdminOverviewResponse = {
      month,
      todayStr,
      totalUsers: 0,
      maleCount: 0,
      femaleCount: 0,
      activeTodayCount: 0,
      fajrDoneTodayCount: 0,
      averageMonthPoints: 0,
      averageMonthScore: 0,
      totalMonthFullDays: 0,
      orgWaqtStats: PRAYER_METADATA.map((m) => ({
        key: m.key,
        labelBn: m.labelBn,
        totalDays: 0,
        completedDays: 0,
        jamatDays: 0,
        completionPercent: 0,
        jamatPercent: 0,
      })),
      orgExtraStats: EXTRA_AMAL_METADATA.map((m) => ({
        key: m.key,
        labelBn: m.labelBn,
        subtitleBn: `প্রতিদিন ${m.points} পয়েন্ট`,
        completedDays: 0,
        totalDays: 0,
        percent: 0,
      })),
      users: [],
    };
    return NextResponse.json(empty);
  }

  const { user, isAdmin } = await verifyAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const serviceDb = createServiceAdminClient();
  const db = serviceDb ?? (await createClient());
  if (!db) {
    return NextResponse.json(
      { error: "Database client unavailable" },
      { status: 503 }
    );
  }

  const { start: monthStart, end: monthEnd } = getMonthBounds(month);
  const streakLookbackStart = addDays(todayStr, -120);
  const isCurrentMonth = month === defaultMonth;

  const [profilesRes, monthLogsRes, streakLogsRes, todayLogsRes, authUsersRes] =
    await Promise.all([
      db
        .from("profiles")
        .select("id, full_name, gender, role, fajr_goal_days, created_at")
        .order("created_at", { ascending: false }),
      db
        .from("prayer_logs")
        .select("*")
        .gte("log_date", monthStart)
        .lte("log_date", monthEnd)
        .limit(10000),
      db
        .from("prayer_logs")
        .select("user_id, log_date, fajr_status")
        .gte("log_date", streakLookbackStart)
        .lte("log_date", todayStr)
        .limit(10000),
      isCurrentMonth
        ? Promise.resolve({ data: null, error: null })
        : db.from("prayer_logs").select("*").eq("log_date", todayStr),
      serviceDb
        ? serviceDb.auth.admin.listUsers({ page: 1, perPage: 1000 })
        : Promise.resolve({ data: { users: [] }, error: null }),
    ]);

  const queryError =
    profilesRes.error ||
    monthLogsRes.error ||
    streakLogsRes.error ||
    todayLogsRes.error;
  if (queryError) {
    return NextResponse.json(
      { error: queryError.message },
      { status: 500 }
    );
  }

  const authUserMap = new Map<
    string,
    { email: string; authProvider: string; lastSignInAt: string | null }
  >();
  for (const authUser of authUsersRes.data?.users ?? []) {
    const provider =
      typeof authUser.app_metadata?.provider === "string"
        ? authUser.app_metadata.provider
        : "email";
    authUserMap.set(authUser.id, {
      email: authUser.email ?? "",
      authProvider: provider,
      lastSignInAt: authUser.last_sign_in_at ?? null,
    });
  }

  // Pure admin accounts manage the platform and are excluded from participant statistics.
  const profiles = ((profilesRes.data ?? []) as UserProfile[]).filter(
    (p) => p.role !== "admin"
  );
  const monthLogs = (monthLogsRes.data ?? []) as DailyPrayerLog[];
  const streakLogs = (streakLogsRes.data ?? []) as Array<{
    user_id: string;
    log_date: string;
    fajr_status: PrayerStatus;
  }>;

  const logsByUser = new Map<string, DailyPrayerLog[]>();
  for (const row of monthLogs) {
    if (!row.user_id) continue;
    const list = logsByUser.get(row.user_id) ?? [];
    list.push(row);
    logsByUser.set(row.user_id, list);
  }

  const todayRowByUser = new Map<string, DailyPrayerLog>();
  for (const row of (todayLogsRes.data ?? []) as DailyPrayerLog[]) {
    if (row.user_id) todayRowByUser.set(row.user_id, row);
  }

  const fajrStatusByUser = new Map<string, Map<string, PrayerStatus>>();
  const latestActivityByUser = new Map<string, string>();
  for (const row of streakLogs) {
    const map = fajrStatusByUser.get(row.user_id) ?? new Map<string, PrayerStatus>();
    map.set(row.log_date, row.fajr_status);
    fajrStatusByUser.set(row.user_id, map);
    const prevLatest = latestActivityByUser.get(row.user_id);
    if (row.fajr_status !== "pending" && (!prevLatest || row.log_date > prevLatest)) {
      latestActivityByUser.set(row.user_id, row.log_date);
    }
  }

  let maleCount = 0;
  let femaleCount = 0;
  let activeTodayCount = 0;
  let fajrDoneTodayCount = 0;
  let totalMonthFullDays = 0;
  let totalPointsSum = 0;
  let totalScoreSum = 0;
  let usersWithLogs = 0;

  const orgExtraTotals: Record<ExtraAmalKey, number> = {
    quran_recitation: 0,
    hadith_reading: 0,
    nafl_prayer: 0,
  };

  const orgWaqtTotals: Record<
    PrayerName,
    { completed: number; jamat: number }
  > = {
    fajr: { completed: 0, jamat: 0 },
    dhuhr: { completed: 0, jamat: 0 },
    asr: { completed: 0, jamat: 0 },
    maghrib: { completed: 0, jamat: 0 },
    isha: { completed: 0, jamat: 0 },
  };
  let orgTotalLoggedDays = 0;

  const users: AdminUserStat[] = profiles.map((p) => {
    const gender: Gender = p.gender === "female" ? "female" : "male";
    if (gender === "female") femaleCount += 1;
    else maleCount += 1;

    const uLogs = logsByUser.get(p.id) ?? [];
    const rawToday = isCurrentMonth ? undefined : todayRowByUser.get(p.id);
    let todayRow: DailyPrayerLog | undefined = rawToday
      ? sanitizeWaqtInvariants(rawToday, gender)
      : undefined;
    let monthLoggedDays = 0;
    let monthFullDays = 0;
    let pointsSum = 0;
    let scoreSum = 0;
    let monthJamatCount = 0;
    let monthWitrCount = 0;
    let lastLogDate: string | null = latestActivityByUser.get(p.id) ?? null;
    if (todayRow && isDayLogged(todayRow) && (!lastLogDate || todayRow.log_date > lastLogDate)) {
      lastLogDate = todayRow.log_date;
    }
    const recentLogs: AdminUserDayLog[] = [];

    const monthExtraCounts: Record<ExtraAmalKey, number> = {
      quran_recitation: 0,
      hadith_reading: 0,
      nafl_prayer: 0,
    };

    const waqtCompletedCounts: Record<PrayerName, number> = {
      fajr: 0,
      dhuhr: 0,
      asr: 0,
      maghrib: 0,
      isha: 0,
    };
    const waqtJamatCounts: Record<PrayerName, number> = {
      fajr: 0,
      dhuhr: 0,
      asr: 0,
      maghrib: 0,
      isha: 0,
    };

    for (const rawRow of uLogs) {
      const row = sanitizeWaqtInvariants(rawRow, gender);
      if (row.log_date === todayStr) {
        todayRow = row;
      }
      const completed = countCompletedWaqts(row);
      const pts = calculateDailyPoints(row, gender);
      const pct = pointsToPercent(pts);
      const logged = isDayLogged(row);
      const naflDone = hasAnyNaflDone(row);
      if (logged) {
        monthLoggedDays += 1;
        pointsSum += pts;
        scoreSum += pct;
        if (!lastLogDate || row.log_date > lastLogDate) {
          lastLogDate = row.log_date;
        }
      }
      if (completed === 5) {
        monthFullDays += 1;
      }
      if (row.witr_done && row.isha_status !== "excused") {
        monthWitrCount += 1;
      }
      if (row.quran_recitation) {
        monthExtraCounts.quran_recitation += 1;
        orgExtraTotals.quran_recitation += 1;
      }
      if (row.hadith_reading) {
        monthExtraCounts.hadith_reading += 1;
        orgExtraTotals.hadith_reading += 1;
      }
      if (naflDone) {
        monthExtraCounts.nafl_prayer += 1;
        orgExtraTotals.nafl_prayer += 1;
      }
      for (const meta of PRAYER_METADATA) {
        const status = row[getStatusField(meta.key)] as PrayerStatus;
        const jamat =
          gender !== "female" &&
          status === "ontime" &&
          Boolean(row[getJamatField(meta.key)]);
        if (isPrayerDone(status)) {
          waqtCompletedCounts[meta.key] += 1;
          orgWaqtTotals[meta.key].completed += 1;
          if (jamat) {
            waqtJamatCounts[meta.key] += 1;
            orgWaqtTotals[meta.key].jamat += 1;
            monthJamatCount += 1;
          }
        }
      }
      if (logged || row.note?.trim() || (row.witr_done && row.isha_status !== "excused")) {
        recentLogs.push({
          date: row.log_date,
          points: pts,
          score: pct,
          completedCount: completed,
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
          witrDone: Boolean(row.witr_done && row.isha_status !== "excused"),
          note: row.note ?? "",
        });
      }
    }

    recentLogs.sort((a, b) => b.date.localeCompare(a.date));

    const todayCompletedCount = todayRow ? countCompletedWaqts(todayRow) : 0;
    const todayPoints = todayRow ? calculateDailyPoints(todayRow, gender) : 0;
    const todayScore = pointsToPercent(todayPoints);
    const todayStatuses: Record<PrayerName, PrayerStatus> = {
      fajr: todayRow?.fajr_status ?? "pending",
      dhuhr: todayRow?.dhuhr_status ?? "pending",
      asr: todayRow?.asr_status ?? "pending",
      maghrib: todayRow?.maghrib_status ?? "pending",
      isha: todayRow?.isha_status ?? "pending",
    };
    const todayWaqtPoints: Record<PrayerName, number> = {
      fajr: todayRow ? calculateWaqtPoints("fajr", todayRow, gender) : 0,
      dhuhr: todayRow ? calculateWaqtPoints("dhuhr", todayRow, gender) : 0,
      asr: todayRow ? calculateWaqtPoints("asr", todayRow, gender) : 0,
      maghrib: todayRow ? calculateWaqtPoints("maghrib", todayRow, gender) : 0,
      isha: todayRow ? calculateWaqtPoints("isha", todayRow, gender) : 0,
    };
    const todayExtras: Record<ExtraAmalKey, boolean> = {
      quran_recitation: Boolean(todayRow?.quran_recitation),
      hadith_reading: Boolean(todayRow?.hadith_reading),
      nafl_prayer: todayRow ? hasAnyNaflDone(todayRow) : false,
    };

    if (todayRow && isDayLogged(todayRow)) activeTodayCount += 1;
    if (isFajrStreakStatus(todayStatuses.fajr)) fajrDoneTodayCount += 1;

    const monthAveragePoints =
      monthLoggedDays > 0
        ? Math.round((pointsSum / monthLoggedDays) * 10) / 10
        : 0;
    const monthAverageScore =
      monthLoggedDays > 0 ? Math.round(scoreSum / monthLoggedDays) : 0;

    if (monthLoggedDays > 0) {
      usersWithLogs += 1;
      totalPointsSum += monthAveragePoints;
      totalScoreSum += monthAverageScore;
      orgTotalLoggedDays += monthLoggedDays;
    }
    totalMonthFullDays += monthFullDays;

    const rawFajrMap = fajrStatusByUser.get(p.id) ?? new Map<string, PrayerStatus>();
    const fajrMap = new Map<string, PrayerStatus>();
    for (const [d, st] of rawFajrMap) {
      fajrMap.set(d, gender === "male" && st === "excused" ? "pending" : st);
    }
    const { currentFajrStreak, bestFajrStreak } = computeFajrStreakStats({
      todayStr,
      gender,
      statusByDate: fajrMap,
      lookbackDays: 120,
    });

    const authInfo = authUserMap.get(p.id);

    return {
      id: p.id,
      full_name: p.full_name || authInfo?.email.split("@")[0] || "সদস্য",
      email: authInfo?.email ?? "",
      authProvider: authInfo?.authProvider ?? "email",
      lastSignInAt: authInfo?.lastSignInAt ?? null,
      lastLogDate,
      gender,
      role: p.role === "admin" ? "admin" : "member",
      fajr_goal_days: p.fajr_goal_days ?? 30,
      joined_at: p.created_at ?? "",
      todayCompletedCount,
      todayPoints,
      todayScore,
      todayStatuses,
      todayWaqtPoints,
      todayExtras,
      todayWitrDone: Boolean(todayRow?.witr_done),
      todayNote: todayRow?.note ?? "",
      monthLoggedDays,
      monthFullDays,
      monthTotalPoints: pointsSum,
      monthAveragePoints,
      monthAverageScore,
      monthJamatCount,
      monthWitrCount,
      monthExtraCounts,
      currentFajrStreak,
      bestFajrStreak,
      waqtCompletedCounts,
      waqtJamatCounts,
      recentLogs,
    };
  });

  const orgDenominator = Math.max(1, orgTotalLoggedDays);

  const orgWaqtStats: WaqtProgressStat[] = PRAYER_METADATA.map((meta) => {
    const completedDays = orgWaqtTotals[meta.key].completed;
    const jamatDays = orgWaqtTotals[meta.key].jamat;
    return {
      key: meta.key,
      labelBn: meta.labelBn,
      totalDays: orgTotalLoggedDays,
      completedDays,
      jamatDays,
      completionPercent:
        orgTotalLoggedDays > 0
          ? Math.round((completedDays / orgDenominator) * 100)
          : 0,
      jamatPercent:
        orgTotalLoggedDays > 0
          ? Math.round((jamatDays / orgDenominator) * 100)
          : 0,
    };
  });

  const orgExtraStats: CategoryProgressStat[] = EXTRA_AMAL_METADATA.map(
    (meta) => {
      const completedDays = orgExtraTotals[meta.key];
      return {
        key: meta.key,
        labelBn: meta.labelBn,
        subtitleBn: `প্রতিদিন ${meta.points} পয়েন্ট`,
        completedDays,
        totalDays: orgTotalLoggedDays,
        percent:
          orgTotalLoggedDays > 0
            ? Math.round((completedDays / orgDenominator) * 100)
            : 0,
      };
    }
  );

  const payload: AdminOverviewResponse = {
    month,
    todayStr,
    totalUsers: profiles.length,
    maleCount,
    femaleCount,
    activeTodayCount,
    fajrDoneTodayCount,
    averageMonthPoints:
      usersWithLogs > 0
        ? Math.round((totalPointsSum / usersWithLogs) * 10) / 10
        : 0,
    averageMonthScore:
      usersWithLogs > 0 ? Math.round(totalScoreSum / usersWithLogs) : 0,
    totalMonthFullDays,
    orgWaqtStats,
    orgExtraStats,
    users,
  };

  return NextResponse.json(payload);
}
