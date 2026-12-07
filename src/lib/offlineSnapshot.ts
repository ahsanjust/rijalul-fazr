import type { AnalyticsApiResponse } from "@/app/api/analytics/route";
import type { ProfileLifetimeSummary } from "@/app/api/profile/route";
import { DEFAULT_CAMPAIGN_DAYS } from "@/lib/campaign";
import type { LeaderboardResponse } from "@/lib/leaderboard";
import {
  createEmptyPrayerLog,
  type DailyPrayerLog,
  type Gender,
  type UserProfile,
} from "@/types/amal";

const KEY_PREFIX = "rf_offline_snapshot";
const META_KEY = `${KEY_PREFIX}:meta`;
const DAY_KEY_PREFIX = `${KEY_PREFIX}:day:`;
const PROFILE_KEY = `${KEY_PREFIX}:profile`;
const ANALYTICS_KEY_PREFIX = `${KEY_PREFIX}:analytics:`;
const ANALYTICS_LAST_MONTH_KEY = `${KEY_PREFIX}:analytics_last_month`;
const LEADERBOARD_KEY_PREFIX = `${KEY_PREFIX}:leaderboard:`;
const LEADERBOARD_LAST_MONTH_KEY = `${KEY_PREFIX}:leaderboard_last_month`;

/**
 * Storage access throws in private browsing / full quarantined profiles, so
 * every read and write funnels through this guarded lookup.
 */
function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export interface OfflineDailySnapshot {
  userId: string;
  gender: Gender;
  userName: string;
  fajrGoalDays: number;
  todayStr: string;
  weekCounts: Record<string, number>;
  log: DailyPrayerLog;
}

export type OfflineDailySnapshotPayload = OfflineDailySnapshot;

/**
 * Remembers the last known user + today snapshot so `/dashboard` can still
 * paint (and stay editable) when the network is gone on a cold start.
 */
export function saveOfflineDailySnapshot(
  payload: OfflineDailySnapshotPayload
): void {
  const dateStr = payload.log?.log_date;
  const store = getStorage();
  if (!store || !dateStr) return;

  try {
    const meta = {
      userId: payload.userId ?? "",
      gender: payload.gender === "female" ? "female" : "male",
      userName: payload.userName ?? "",
      fajrGoalDays:
        typeof payload.fajrGoalDays === "number"
          ? payload.fajrGoalDays
          : DEFAULT_CAMPAIGN_DAYS,
      todayStr: payload.todayStr || dateStr,
      weekCounts: payload.weekCounts ?? {},
      savedAt: Date.now(),
    };
    store.setItem(META_KEY, JSON.stringify(meta));
    store.setItem(`${DAY_KEY_PREFIX}${dateStr}`, JSON.stringify(payload.log));
  } catch {
    // Quota limits or blocked storage must never break the dashboard.
  }
}

/**
 * Reads the persisted snapshot. When `dateStr` has no cached day yet (for
 * example a new Amal day started while offline) the stored user metadata is
 * returned with a fresh empty log, so another day's prayers are never reused.
 */
export function readOfflineDailySnapshot(
  dateStr?: string
): OfflineDailySnapshot | null {
  const store = getStorage();
  if (!store) return null;

  try {
    const rawMeta = store.getItem(META_KEY);
    if (!rawMeta) return null;

    const parsed = JSON.parse(rawMeta) as
      | (Partial<OfflineDailySnapshot> & { savedAt?: number })
      | null;
    if (!parsed || typeof parsed !== "object") return null;

    const todayStr =
      typeof parsed.todayStr === "string" ? parsed.todayStr : "";
    const targetDate = dateStr || todayStr;
    const gender: Gender = parsed.gender === "female" ? "female" : "male";
    const weekCounts =
      parsed.weekCounts && typeof parsed.weekCounts === "object"
        ? parsed.weekCounts
        : {};

    let dayLog: DailyPrayerLog | null = null;
    if (targetDate) {
      const rawDay = store.getItem(`${DAY_KEY_PREFIX}${targetDate}`);
      if (rawDay) {
        const parsedDay = JSON.parse(rawDay) as Partial<DailyPrayerLog> | null;
        if (
          parsedDay &&
          typeof parsedDay === "object" &&
          parsedDay.log_date === targetDate
        ) {
          dayLog = parsedDay as DailyPrayerLog;
        }
      }
    }

    return {
      userId: typeof parsed.userId === "string" ? parsed.userId : "",
      gender,
      userName: typeof parsed.userName === "string" ? parsed.userName : "",
      fajrGoalDays:
        typeof parsed.fajrGoalDays === "number"
          ? parsed.fajrGoalDays
          : DEFAULT_CAMPAIGN_DAYS,
      weekCounts,
      todayStr: todayStr || targetDate,
      log: dayLog ?? createEmptyPrayerLog(targetDate),
    };
  } catch {
    return null;
  }
}

/** Returns true only when an actual day log for `dateStr` exists in offline storage. */
export function hasCachedOfflineDailyDay(dateStr: string): boolean {
  const store = getStorage();
  if (!store || !dateStr) return false;
  try {
    const rawDay = store.getItem(`${DAY_KEY_PREFIX}${dateStr}`);
    if (!rawDay) return false;
    const parsed = JSON.parse(rawDay) as Partial<DailyPrayerLog> | null;
    return Boolean(parsed && typeof parsed === "object" && parsed.log_date === dateStr);
  } catch {
    return false;
  }
}

export interface OfflineTimedEntry<T> {
  data: T;
  savedAt: number;
}

export interface OfflineProfileSnapshot {
  profile: UserProfile;
  email: string;
  summary: ProfileLifetimeSummary;
  savedAt: number;
}

function writeTimedEntry<T>(
  keyPrefix: string,
  lastMonthKey: string,
  month: string,
  data: T,
  options?: { updateLastMonth?: boolean }
): void {
  const store = getStorage();
  if (!store || !month) return;

  try {
    const entry: OfflineTimedEntry<T> = {
      data,
      savedAt: Date.now(),
    };
    store.setItem(`${keyPrefix}${month}`, JSON.stringify(entry));
    if (options?.updateLastMonth !== false) {
      store.setItem(lastMonthKey, month);
    }
  } catch {
    // Quota limits or blocked storage must never break the page.
  }
}

function readTimedEntry<T>(
  keyPrefix: string,
  lastMonthKey: string,
  month?: string
): OfflineTimedEntry<T> | null {
  const store = getStorage();
  if (!store) return null;

  try {
    const targetMonth = month || store.getItem(lastMonthKey) || "";
    if (!targetMonth) return null;

    const raw = store.getItem(`${keyPrefix}${targetMonth}`);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<OfflineTimedEntry<T>> | null;
    if (!parsed || typeof parsed !== "object" || !parsed.data) return null;

    return {
      data: parsed.data,
      savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : 0,
    };
  } catch {
    return null;
  }
}

/**
 * Persists the signed-in user's profile and lifetime summary so the "আমি" tab
 * opens seamlessly offline on cold starts as well as mid-session disconnects.
 */
export function saveOfflineProfileSnapshot(payload: {
  profile: UserProfile;
  email: string;
  summary: ProfileLifetimeSummary;
}): void {
  const store = getStorage();
  if (!store || !payload.profile) return;

  try {
    const entry: OfflineProfileSnapshot = {
      profile: payload.profile,
      email: payload.email ?? "",
      summary: payload.summary,
      savedAt: Date.now(),
    };
    store.setItem(PROFILE_KEY, JSON.stringify(entry));
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

/**
 * Reads the persisted profile snapshot, or returns null if none exists.
 */
export function readOfflineProfileSnapshot(): OfflineProfileSnapshot | null {
  const store = getStorage();
  if (!store) return null;

  try {
    const raw = store.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OfflineProfileSnapshot> | null;
    if (!parsed || typeof parsed !== "object" || !parsed.profile) return null;

    return {
      profile: parsed.profile,
      email: typeof parsed.email === "string" ? parsed.email : "",
      summary: parsed.summary ?? {
        totalLoggedDays: 0,
        totalPoints: 0,
        totalFullDays: 0,
        totalFajrDays: 0,
        bestFajrStreak: 0,
      },
      savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : 0,
    };
  } catch {
    return null;
  }
}

/**
 * Persists monthly analytics for offline viewing in "অগ্রগতি".
 */
export function saveOfflineAnalyticsSnapshot(
  month: string,
  data: AnalyticsApiResponse,
  options?: { updateLastMonth?: boolean }
): void {
  writeTimedEntry(
    ANALYTICS_KEY_PREFIX,
    ANALYTICS_LAST_MONTH_KEY,
    month,
    data,
    options
  );
}

/**
 * Reads the persisted monthly analytics snapshot (or the most recently viewed month).
 */
export function readOfflineAnalyticsSnapshot(
  month?: string
): OfflineTimedEntry<AnalyticsApiResponse> | null {
  return readTimedEntry<AnalyticsApiResponse>(
    ANALYTICS_KEY_PREFIX,
    ANALYTICS_LAST_MONTH_KEY,
    month
  );
}

/**
 * Persists the last fetched leaderboard so offline users can still review
 * the most recent online standings with an explicit stale notice.
 */
export function saveOfflineLeaderboardSnapshot(
  month: string,
  data: LeaderboardResponse,
  options?: { updateLastMonth?: boolean }
): void {
  writeTimedEntry(
    LEADERBOARD_KEY_PREFIX,
    LEADERBOARD_LAST_MONTH_KEY,
    month,
    data,
    options
  );
}

/**
 * Reads the persisted leaderboard snapshot for `month`, falling back to the
 * last viewed month when `month` is omitted.
 */
export function readOfflineLeaderboardSnapshot(
  month?: string
): OfflineTimedEntry<LeaderboardResponse> | null {
  return readTimedEntry<LeaderboardResponse>(
    LEADERBOARD_KEY_PREFIX,
    LEADERBOARD_LAST_MONTH_KEY,
    month
  );
}

/**
 * Drops every persisted offline snapshot so the next account signing in on
 * this device never sees the previous user's data.
 */
export function clearOfflineDailySnapshots(): void {
  const store = getStorage();
  if (!store) return;

  const keys: string[] = [];
  try {
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index);
      if (key && key.startsWith(KEY_PREFIX)) keys.push(key);
    }
    for (const key of keys) store.removeItem(key);
  } catch {
    // Ignore storage access errors.
  }
}
