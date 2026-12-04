import type { DailyPrayerLog } from "@/types/amal";

const KEY_PREFIX = "rf_pending_log";

function buildKey(userId: string, dateStr: string): string {
  return `${KEY_PREFIX}:${userId || "local"}:${dateStr}`;
}

/**
 * Storage access can throw in private browsing / hardened browsers, so every
 * helper funnels through this single guarded lookup.
 */
function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export interface PendingDraftRecord {
  log: DailyPrayerLog;
  savedAt: number;
}

function readDraft(
  store: Storage,
  key: string,
  dateStr: string
): DailyPrayerLog | null {
  const raw = store.getItem(key);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PendingDraftRecord> | null;
    const log = parsed?.log;
    if (
      !log ||
      typeof log !== "object" ||
      !log.log_date ||
      log.log_date !== dateStr
    ) {
      return null;
    }
    return log;
  } catch {
    return null;
  }
}

/**
 * Persists an unsynced daily prayer log locally so network drops or tab
 * closures never silently discard a user's prayer record.
 */
export function writePendingLog(userId: string, log: DailyPrayerLog): void {
  if (typeof window === "undefined" || !log.log_date) return;
  const store = getStorage();
  if (!store) return;
  try {
    const payload: PendingDraftRecord = {
      log,
      savedAt: Date.now(),
    };
    store.setItem(buildKey(userId, log.log_date), JSON.stringify(payload));
  } catch {
    // Private browsing or quota limits can throw; keep app responsive.
  }
}

export function readPendingLog(
  userId: string,
  dateStr: string
): DailyPrayerLog | null {
  if (typeof window === "undefined" || !dateStr) return null;
  const store = getStorage();
  if (!store) return null;
  try {
    return readDraft(store, buildKey(userId, dateStr), dateStr);
  } catch {
    return null;
  }
}

/**
 * Returns every unsynced draft for one user (across all dates) ordered by
 * `log_date` ascending, skipping corrupt or mismatched entries.
 */
export function listPendingLogs(userId: string): DailyPrayerLog[] {
  const store = getStorage();
  if (!store) return [];

  const prefix = buildKey(userId, "");
  const drafts: DailyPrayerLog[] = [];

  try {
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index);
      if (!key || !key.startsWith(prefix)) continue;
      const dateStr = key.slice(prefix.length);
      if (!dateStr) continue;
      const draft = readDraft(store, key, dateStr);
      if (draft) drafts.push(draft);
    }
  } catch {
    // Storage enumeration can throw; fall through with what we gathered.
  }

  return drafts.sort((a, b) => a.log_date.localeCompare(b.log_date));
}

export function clearPendingLog(userId: string, dateStr: string): void {
  if (typeof window === "undefined" || !dateStr) return;
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(buildKey(userId, dateStr));
  } catch {
    // Ignore storage access errors.
  }
}

/**
 * Removes buffered drafts for a clean logout: all users' drafts when no
 * `userId` is given, otherwise only that user's `rf_pending_log:*` keys.
 */
export function clearAllPendingLogsForUser(userId?: string): void {
  const store = getStorage();
  if (!store) return;

  const prefix = userId ? `${KEY_PREFIX}:${userId}:` : `${KEY_PREFIX}:`;
  const keys: string[] = [];

  try {
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index);
      if (key && key.startsWith(prefix)) keys.push(key);
    }
    for (const key of keys) store.removeItem(key);
  } catch {
    // Ignore storage access errors.
  }
}
