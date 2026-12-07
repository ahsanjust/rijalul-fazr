export interface RfAndroidBridge {
  saveBase64File?: (base64Data: string, filename: string, mimeType: string) => boolean;
  saveTextFile?: (textContent: string, filename: string, mimeType: string) => boolean;
  notifyAppReady?: () => void;
}

export interface CapacitorPluginListenerHandle {
  remove: () => Promise<void>;
}

export interface CapacitorAppPlugin {
  addListener: (
    eventName: "appUrlOpen" | "backButton",
    listenerFunc: (event: { url?: string; canGoBack?: boolean }) => void
  ) => Promise<CapacitorPluginListenerHandle> | CapacitorPluginListenerHandle;
  exitApp: () => Promise<void>;
}

export interface CapacitorBrowserPlugin {
  open: (options: { url: string; toolbarColor?: string }) => Promise<void>;
  close: () => Promise<void>;
  addListener?: (
    eventName: "browserFinished",
    listenerFunc: () => void
  ) => Promise<CapacitorPluginListenerHandle> | CapacitorPluginListenerHandle;
}

export interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    App?: CapacitorAppPlugin;
    Browser?: CapacitorBrowserPlugin;
  };
}

declare global {
  interface Window {
    Capacitor?: CapacitorGlobal;
    RfAndroidBridge?: RfAndroidBridge;
  }
}

/**
 * Returns true only when running inside the Capacitor native Android/iOS shell.
 * Browser and standard PWA sessions always return false.
 */
export function isCapacitorNative(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(window.Capacitor?.isNativePlatform?.());
}

export interface ApkUpdateBannerSignals {
  capacitorNative: boolean;
  displayModeStandalone: boolean;
  fromTwaReferrer: boolean;
  sessionTwaFlag: boolean;
  knownVersion: number;
  latestVersion: number;
  dismissed: boolean;
}

/**
 * Shows the APK upgrade prompt strictly inside Android APK shells
 * (Capacitor native WebView or legacy TWA standalone sessions) and never
 * in normal desktop/mobile website browsers.
 */
export function shouldShowApkUpdateBanner(
  signals: ApkUpdateBannerSignals
): boolean {
  if (signals.dismissed) return false;
  if (signals.knownVersion >= signals.latestVersion) return false;
  if (signals.capacitorNative) return true;
  if (signals.fromTwaReferrer) return true;
  return signals.displayModeStandalone && signals.sessionTwaFlag;
}

/** Ensures internal redirects stay relative to our own origin. */
export function sanitizeMobileNextPath(rawNext: string | null | undefined): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/dashboard";
  }
  return rawNext;
}

export function buildMobileAuthDeepLink(params: {
  accessToken: string;
  refreshToken: string;
  nextPath: string;
}): string {
  const query = new URLSearchParams({
    at: params.accessToken,
    rt: params.refreshToken,
    next: sanitizeMobileNextPath(params.nextPath),
  });
  return `bondrijalul://auth-callback?${query.toString()}`;
}
