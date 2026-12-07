/**
 * Tiny in-memory SWR-style cache for client components.
 *
 * - Reads are synchronous, so revisiting a tab / date / month paints instantly.
 * - Entries keep `updatedAt` so callers can refresh silently in the background.
 * - Server rendering is a no-op, which keeps user data out of the shared
 *   module scope during SSR.
 */

export interface CacheEntry<T> {
  data: T;
  updatedAt: number;
}

const store = new Map<string, CacheEntry<unknown>>();

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function getCache<T>(key: string): CacheEntry<T> | undefined {
  if (!isBrowser()) return undefined;
  return store.get(key) as CacheEntry<T> | undefined;
}

export function setCache<T>(key: string, data: T): void {
  if (!isBrowser()) return;
  store.set(key, { data, updatedAt: Date.now() });
}

export function hasCache(key: string): boolean {
  if (!isBrowser()) return false;
  return store.has(key);
}

export function isCacheFresh(key: string, maxAgeMs: number): boolean {
  const entry = getCache<unknown>(key);
  if (!entry) return false;
  return Date.now() - entry.updatedAt < maxAgeMs;
}

export function invalidateCache(key: string): void {
  if (!isBrowser()) return;
  store.delete(key);
}

export function invalidatePrefix(prefix: string): void {
  if (!isBrowser()) return;
  for (const key of Array.from(store.keys())) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}
