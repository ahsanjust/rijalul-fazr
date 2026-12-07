import {
  calculateDailyPoints,
  computeFajrStreakStats,
  countCompletedWaqts,
  isDayLogged,
  pointsToPercent,
  sanitizeWaqtInvariants,
  toBanglaNumber,
} from "@/lib/scoring";
import type { DailyPrayerLog, Gender, PrayerStatus } from "@/types/amal";

export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  isSelf: boolean;
  monthTotalPoints: number;
  monthAveragePoints: number;
  monthAverageScore: number;
  monthLoggedDays: number;
  monthFullDays: number;
  currentFajrStreak: number;
}

export interface LeaderboardResponse {
  month: string;
  totalParticipants: number;
  myRank: number | null;
  myEntry: LeaderboardEntry | null;
  topEntries: LeaderboardEntry[];
}

export interface LeaderboardProfileInput {
  id: string;
  full_name: string;
  gender: Gender;
}

export interface LeaderboardFajrLog {
  user_id: string;
  log_date: string;
  fajr_status: PrayerStatus;
}

/**
 * Computes privacy-safe Rijalul-Fazr campaign rankings sorted by total monthly
 * points (with Fajr streak & daily average as tie-breakers).
 * All other participants' real names are masked with neutral anonymous labels
 * so only the signed-in user sees their own identity and rank.
 */
export function buildLeaderboard(params: {
  month: string;
  todayStr: string;
  currentUserId: string;
  profiles: LeaderboardProfileInput[];
  monthLogs: DailyPrayerLog[];
  streakLogs: LeaderboardFajrLog[];
  limit?: number;
}): LeaderboardResponse {
  const {
    month,
    todayStr,
    currentUserId,
    profiles,
    monthLogs,
    streakLogs,
    limit = 15,
  } = params;

  const logsByUser = new Map<string, DailyPrayerLog[]>();
  for (const row of monthLogs) {
    if (!row.user_id) continue;
    const list = logsByUser.get(row.user_id) ?? [];
    list.push(row);
    logsByUser.set(row.user_id, list);
  }

  const fajrStatusByUser = new Map<string, Map<string, PrayerStatus>>();
  for (const row of streakLogs) {
    const map = fajrStatusByUser.get(row.user_id) ?? new Map<string, PrayerStatus>();
    map.set(row.log_date, row.fajr_status);
    fajrStatusByUser.set(row.user_id, map);
  }

  interface RawCandidate {
    userId: string;
    fullName: string;
    gender: Gender;
    isSelf: boolean;
    monthTotalPoints: number;
    monthAveragePoints: number;
    monthAverageScore: number;
    monthLoggedDays: number;
    monthFullDays: number;
    currentFajrStreak: number;
  }

  const candidates: RawCandidate[] = [];

  for (const p of profiles) {
    const isSelf = p.id === currentUserId;
    const gender: Gender = p.gender === "female" ? "female" : "male";
    const uLogs = logsByUser.get(p.id) ?? [];

    let monthTotalPoints = 0;
    let monthLoggedDays = 0;
    let monthFullDays = 0;
    let scoreSum = 0;

    for (const rawRow of uLogs) {
      const row = sanitizeWaqtInvariants(rawRow, gender);
      if (!isDayLogged(row)) continue;
      const pts = calculateDailyPoints(row, gender);
      monthTotalPoints += pts;
      monthLoggedDays += 1;
      scoreSum += pointsToPercent(pts);
      if (countCompletedWaqts(row) === 5) {
        monthFullDays += 1;
      }
    }

    if (monthLoggedDays === 0 && !isSelf) continue;

    const rawFajrMap = fajrStatusByUser.get(p.id) ?? new Map<string, PrayerStatus>();
    const fajrMap = new Map<string, PrayerStatus>();
    for (const [d, st] of rawFajrMap) {
      fajrMap.set(d, gender === "male" && st === "excused" ? "pending" : st);
    }
    const { currentFajrStreak } = computeFajrStreakStats({
      todayStr,
      gender,
      statusByDate: fajrMap,
      lookbackDays: 120,
    });

    candidates.push({
      userId: p.id,
      fullName: p.full_name?.trim() || "সদস্য",
      gender,
      isSelf,
      monthTotalPoints,
      monthAveragePoints:
        monthLoggedDays > 0
          ? Math.round((monthTotalPoints / monthLoggedDays) * 10) / 10
          : 0,
      monthAverageScore:
        monthLoggedDays > 0 ? Math.round(scoreSum / monthLoggedDays) : 0,
      monthLoggedDays,
      monthFullDays,
      currentFajrStreak,
    });
  }

  candidates.sort((a, b) => {
    if (b.monthTotalPoints !== a.monthTotalPoints) {
      return b.monthTotalPoints - a.monthTotalPoints;
    }
    if (b.currentFajrStreak !== a.currentFajrStreak) {
      return b.currentFajrStreak - a.currentFajrStreak;
    }
    if (b.monthAveragePoints !== a.monthAveragePoints) {
      return b.monthAveragePoints - a.monthAveragePoints;
    }
    return a.userId.localeCompare(b.userId);
  });

  let myRank: number | null = null;
  let myEntry: LeaderboardEntry | null = null;

  const ranked: LeaderboardEntry[] = candidates.map((c, idx) => {
    const rank = idx + 1;
    const displayName = c.isSelf
      ? c.fullName
      : `সদস্য #${toBanglaNumber(rank)}`;

    const entry: LeaderboardEntry = {
      rank,
      displayName,
      isSelf: c.isSelf,
      monthTotalPoints: c.monthTotalPoints,
      monthAveragePoints: c.monthAveragePoints,
      monthAverageScore: c.monthAverageScore,
      monthLoggedDays: c.monthLoggedDays,
      monthFullDays: c.monthFullDays,
      currentFajrStreak: c.currentFajrStreak,
    };

    if (c.isSelf) {
      myRank = rank;
      myEntry = entry;
    }

    return entry;
  });

  return {
    month,
    totalParticipants: ranked.length,
    myRank,
    myEntry,
    topEntries: ranked.slice(0, limit),
  };
}
