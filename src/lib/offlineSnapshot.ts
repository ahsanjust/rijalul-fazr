import { DEFAULT_CAMPAIGN_DAYS } from "@/lib/campaign";
import {
  createEmptyPrayerLog,
  type DailyPrayerLog,
  type Gender,
} from "@/types/amal";

const KEY_PREFIX = "rf_offline_snapshot";
const META_KEY = `${KEY_PREFIX}:meta`;
const DAY_KEY_PREFIX = `${KEY_PREFIX}:day:`;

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
