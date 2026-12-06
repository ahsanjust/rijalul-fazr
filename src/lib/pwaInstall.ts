import { isCapacitorNative } from "./capacitorClient";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallState = "standalone" | "prompt" | "manual";

export type InstallPlatform =
  | "ios"
  | "android_chromium"
  | "android_firefox"
  | "desktop_chromium"
  | "desktop_other";

export interface AppEnvironmentSignals {
  capacitorNative: boolean;
  displayModeStandalone: boolean;
  navigatorStandalone: boolean;
  referrer: string;
  search: string;
  savedTwaFlag: boolean;
}

const TWA_PACKAGE_REFERRER = "android-app://bond.rijalul_fazr.app";
const TWA_STORAGE_KEY = "rf_is_twa";

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const LISTENERS = new Set<() => void>();
let initialized = false;

function emitChange(): void {
  for (const listener of LISTENERS) listener();
}

export function isInstalledAppEnvironment(signals: AppEnvironmentSignals): boolean {
  if (signals.capacitorNative) return true;
  if (signals.displayModeStandalone) return true;
  if (signals.navigatorStandalone) return true;
  if (signals.referrer.startsWith(TWA_PACKAGE_REFERRER)) return true;
  if (signals.savedTwaFlag) return true;

  if (signals.search) {
    try {
      const apkParam = Number(new URLSearchParams(signals.search).get("apk") || "0");
      if (apkParam > 0) return true;
    } catch {
      // Ignore malformed query strings.
    }
  }

  return false;
}

export function initPwaListeners(): void {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    emitChange();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    emitChange();
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Service worker registration is best-effort for installability.
    });
  }
}

export function subscribeInstallState(listener: () => void): () => void {
  initPwaListeners();
  LISTENERS.add(listener);
  return () => {
    LISTENERS.delete(listener);
  };
}

export function getInstallSnapshot(): InstallState {
  if (typeof window === "undefined") return "manual";

  const nav = navigator as Navigator & { standalone?: boolean };
  const displayModeStandalone = Boolean(
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
      window.matchMedia?.("(display-mode: fullscreen)")?.matches ||
      window.matchMedia?.("(display-mode: minimal-ui)")?.matches
  );

  let savedTwaFlag = false;
  try {
    savedTwaFlag = window.localStorage.getItem(TWA_STORAGE_KEY) === "1";
  } catch {
    savedTwaFlag = false;
  }

  if (
    isInstalledAppEnvironment({
      capacitorNative: isCapacitorNative(),
      displayModeStandalone,
      navigatorStandalone: nav.standalone === true,
      referrer: document.referrer || "",
      search: window.location.search || "",
      savedTwaFlag,
    })
  ) {
    return "standalone";
  }

  if (deferredPrompt) return "prompt";
  return "manual";
}

export async function triggerNativeInstallPrompt(): Promise<boolean> {
  if (!deferredPrompt) return false;
  await deferredPrompt.prompt();
  const choice = await deferredPrompt.userChoice;
  deferredPrompt = null;
  emitChange();
  return choice.outcome === "accepted";
}

export function detectInstallPlatform(ua: string): InstallPlatform {
  const lower = ua.toLowerCase();
  if (/iphone|ipad|ipod/.test(lower)) {
    return "ios";
  }
  if (/android/.test(lower)) {
    return /firefox/.test(lower) ? "android_firefox" : "android_chromium";
  }
  if (/firefox/.test(lower) || !/chrome|edg|opr|crios/.test(lower)) {
    return "desktop_other";
  }
  return "desktop_chromium";
}
