import {
  calculateDailyPoints,
  countCompletedWaqts,
  isDayLogged,
  isPrayerDone,
  pointsToPercent,
  toBanglaNumber,
} from "@/lib/scoring";
import type { DailyPrayerLog, Gender, PrayerStatus } from "@/types/amal";

export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  gender: Gender;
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

function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + delta);
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Computes privacy-safe Rijalul-Fazr campaign rankings sorted by total monthly
 * points (with Fajr streak & daily average as tie-breakers).
 * Female members' real names are masked for other participants to preserve privacy.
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

  const fajrDatesByUser = new Map<string, Set<string>>();
  for (const row of streakLogs) {
    if (!isPrayerDone(row.fajr_status)) continue;
    const set = fajrDatesByUser.get(row.user_id) ?? new Set<string>();
    set.add(row.log_date);
    fajrDatesByUser.set(row.user_id, set);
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

    for (const row of uLogs) {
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

    const fajrSet = fajrDatesByUser.get(p.id) ?? new Set<string>();
    let currentFajrStreak = 0;
    let cursor = fajrSet.has(todayStr) ? todayStr : addDays(todayStr, -1);
    while (fajrSet.has(cursor)) {
      currentFajrStreak += 1;
      cursor = addDays(cursor, -1);
    }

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

  let anonymousSisterCounter = 0;
  let myRank: number | null = null;
  let myEntry: LeaderboardEntry | null = null;

  const ranked: LeaderboardEntry[] = candidates.map((c, idx) => {
    const rank = idx + 1;
    let displayName = c.fullName;
    if (!c.isSelf && c.gender === "female") {
      anonymousSisterCounter += 1;
      displayName = `বোন #${toBanglaNumber(anonymousSisterCounter)}`;
    }

    const entry: LeaderboardEntry = {
      rank,
      displayName,
      gender: c.gender,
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
