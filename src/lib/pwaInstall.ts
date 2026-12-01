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

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const LISTENERS = new Set<() => void>();
let initialized = false;

function emitChange(): void {
  for (const listener of LISTENERS) listener();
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
  if (window.matchMedia?.("(display-mode: standalone)")?.matches) {
    return "standalone";
  }
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) {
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
