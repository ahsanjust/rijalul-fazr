export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "rf_theme";

const listeners = new Set<() => void>();

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  if (preference === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return preference;
}

export function applyThemePreference(preference: ThemePreference): void {
  if (typeof document === "undefined") return;
  const resolved = resolveTheme(preference);
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
}

export function readThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Private browsing may throw
  }
  return "system";
}

export function getResolvedThemeSnapshot(): ResolvedTheme {
  if (typeof document !== "undefined") {
    const attr = document.documentElement.dataset.theme;
    if (attr === "dark" || attr === "light") return attr;
  }
  return resolveTheme(readThemePreference());
}

export function getServerResolvedTheme(): ResolvedTheme {
  return "light";
}

export function setThemePreference(next: ThemePreference): void {
  if (typeof window === "undefined") return;
  try {
    if (next === "system") {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    }
  } catch {
    // Ignore storage failures
  }
  applyThemePreference(next);
  for (const listener of listeners) listener();
}

export function toggleResolvedTheme(): ResolvedTheme {
  const current = getResolvedThemeSnapshot();
  const next: ResolvedTheme = current === "dark" ? "light" : "dark";
  setThemePreference(next);
  return next;
}

export function subscribeToTheme(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      listeners.delete(listener);
    };
  }

  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onMediaChange = () => {
    if (readThemePreference() === "system") applyThemePreference("system");
    listener();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY) return;
    applyThemePreference(readThemePreference());
    listener();
  };

  media.addEventListener("change", onMediaChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", onMediaChange);
    window.removeEventListener("storage", onStorage);
  };
}
