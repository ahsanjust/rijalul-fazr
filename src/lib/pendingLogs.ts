import type { DailyPrayerLog } from "@/types/amal";

const KEY_PREFIX = "rf_pending_log";

function buildKey(userId: string, dateStr: string): string {
  return `${KEY_PREFIX}:${userId || "local"}:${dateStr}`;
}

export interface PendingDraftRecord {
  log: DailyPrayerLog;
  savedAt: number;
}

/**
 * Persists an unsynced daily prayer log locally so network drops or tab
 * closures never silently discard a user's prayer record.
 */
export function writePendingLog(userId: string, log: DailyPrayerLog): void {
  if (typeof window === "undefined" || !log.log_date) return;
  try {
    const payload: PendingDraftRecord = {
      log,
      savedAt: Date.now(),
    };
    window.localStorage.setItem(
      buildKey(userId, log.log_date),
      JSON.stringify(payload)
    );
  } catch {
    // Private browsing or quota limits can throw; keep app responsive.
  }
}

export function readPendingLog(
  userId: string,
  dateStr: string
): DailyPrayerLog | null {
  if (typeof window === "undefined" || !dateStr) return null;
  try {
    const raw = window.localStorage.getItem(buildKey(userId, dateStr));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingDraftRecord> | null;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !parsed.log ||
      parsed.log.log_date !== dateStr
    ) {
      return null;
    }
    return parsed.log;
  } catch {
    return null;
  }
}

export function clearPendingLog(userId: string, dateStr: string): void {
  if (typeof window === "undefined" || !dateStr) return;
  try {
    window.localStorage.removeItem(buildKey(userId, dateStr));
  } catch {
    // Ignore storage access errors.
  }
}
