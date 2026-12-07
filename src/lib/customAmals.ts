export interface CustomAmalItem {
  id: string;
  titleBn: string;
}

export type CustomAmalCheckMap = Record<string, boolean>;

const MAX_CUSTOM_AMALS = 15;
const STORAGE_LISTENERS = new Set<() => void>();
const PARSED_CACHE = new Map<string, { raw: string | null; value: unknown }>();

function emitCustomAmalChange(): void {
  PARSED_CACHE.clear();
  for (const listener of STORAGE_LISTENERS) listener();
}

export function subscribeCustomAmals(listener: () => void): () => void {
  STORAGE_LISTENERS.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (
      event.key?.startsWith("rf_custom_amals:") ||
      event.key?.startsWith("rf_custom_checks:")
    ) {
      PARSED_CACHE.clear();
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    STORAGE_LISTENERS.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function listKey(userId: string): string {
  return `rf_custom_amals:${userId || "local"}`;
}

function checksKey(userId: string, dateStr: string): string {
  return `rf_custom_checks:${userId || "local"}:${dateStr}`;
}

const EMPTY_LIST: CustomAmalItem[] = [];
const EMPTY_CHECKS: CustomAmalCheckMap = {};

export function readCustomAmals(userId: string): CustomAmalItem[] {
  if (typeof window === "undefined") return EMPTY_LIST;
  const key = listKey(userId);
  try {
    const raw = window.localStorage.getItem(key);
    const cached = PARSED_CACHE.get(key);
    if (cached && cached.raw === raw) {
      return cached.value as CustomAmalItem[];
    }
    if (!raw) {
      PARSED_CACHE.set(key, { raw, value: EMPTY_LIST });
      return EMPTY_LIST;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY_LIST;
    const cleaned: CustomAmalItem[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.titleBn === "string" &&
        item.titleBn.trim()
      ) {
        cleaned.push({ id: item.id, titleBn: item.titleBn.trim().slice(0, 60) });
      }
    }
    PARSED_CACHE.set(key, { raw, value: cleaned });
    return cleaned;
  } catch {
    return EMPTY_LIST;
  }
}

export function addCustomAmal(userId: string, rawTitle: string): boolean {
  const titleBn = rawTitle.trim().slice(0, 60);
  if (!titleBn || typeof window === "undefined") return false;

  const current = readCustomAmals(userId);
  if (current.length >= MAX_CUSTOM_AMALS) return false;
  if (current.some((item) => item.titleBn === titleBn)) return false;

  const id = `ca_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const next = [...current, { id, titleBn }];
  try {
    window.localStorage.setItem(listKey(userId), JSON.stringify(next));
    emitCustomAmalChange();
    return true;
  } catch {
    return false;
  }
}

export function removeCustomAmal(userId: string, amalId: string): void {
  if (typeof window === "undefined") return;
  const next = readCustomAmals(userId).filter((item) => item.id !== amalId);
  try {
    window.localStorage.setItem(listKey(userId), JSON.stringify(next));
    emitCustomAmalChange();
  } catch {
    // Ignore storage quota errors
  }
}

export function readCustomAmalChecks(
  userId: string,
  dateStr: string
): CustomAmalCheckMap {
  if (typeof window === "undefined" || !dateStr) return EMPTY_CHECKS;
  const key = checksKey(userId, dateStr);
  try {
    const raw = window.localStorage.getItem(key);
    const cached = PARSED_CACHE.get(key);
    if (cached && cached.raw === raw) {
      return cached.value as CustomAmalCheckMap;
    }
    if (!raw) {
      PARSED_CACHE.set(key, { raw, value: EMPTY_CHECKS });
      return EMPTY_CHECKS;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return EMPTY_CHECKS;
    }
    const cleaned: CustomAmalCheckMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === true) cleaned[k] = true;
    }
    PARSED_CACHE.set(key, { raw, value: cleaned });
    return cleaned;
  } catch {
    return EMPTY_CHECKS;
  }
}

export function toggleCustomAmalCheck(
  userId: string,
  dateStr: string,
  amalId: string
): void {
  if (typeof window === "undefined" || !dateStr) return;
  const current = readCustomAmalChecks(userId, dateStr);
  const next: CustomAmalCheckMap = {
    ...current,
    [amalId]: !current[amalId],
  };
  if (!next[amalId]) delete next[amalId];
  try {
    window.localStorage.setItem(checksKey(userId, dateStr), JSON.stringify(next));
    emitCustomAmalChange();
  } catch {
    // Ignore storage failures
  }
}

export function serializeCustomAmalsBackup(userId: string): string {
  const amals = readCustomAmals(userId);
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      customAmals: amals,
    },
    null,
    2
  );
}

export function restoreCustomAmalsBackup(
  userId: string,
  rawJson: string
): number {
  const parsed = JSON.parse(rawJson) as { customAmals?: unknown };
  if (!parsed || !Array.isArray(parsed.customAmals)) {
    throw new Error("সঠিক ব্যাকআপ ফাইল নয়।");
  }
  const existing = readCustomAmals(userId);
  const seen = new Set(existing.map((i) => i.titleBn));
  const seenIds = new Set(existing.map((i) => i.id));
  const merged = [...existing];
  let added = 0;

  for (const item of parsed.customAmals) {
    if (merged.length >= MAX_CUSTOM_AMALS) break;
    if (
      item &&
      typeof item === "object" &&
      typeof (item as CustomAmalItem).titleBn === "string"
    ) {
      const titleBn = (item as CustomAmalItem).titleBn.trim().slice(0, 60);
      if (titleBn && !seen.has(titleBn)) {
        seen.add(titleBn);
        const rawId =
          typeof (item as CustomAmalItem).id === "string"
            ? (item as CustomAmalItem).id.trim()
            : "";
        let resolvedId = rawId;
        if (!resolvedId || seenIds.has(resolvedId)) {
          resolvedId = `ca_${Date.now().toString(36)}_${added}_${Math.random()
            .toString(36)
            .slice(2, 6)}`;
        }
        seenIds.add(resolvedId);
        merged.push({
          id: resolvedId,
          titleBn,
        });
        added += 1;
      }
    }
  }

  if (typeof window !== "undefined") {
    window.localStorage.setItem(listKey(userId), JSON.stringify(merged));
    emitCustomAmalChange();
  }
  return added;
}
