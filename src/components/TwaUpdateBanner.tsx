"use client";

import { useEffect, useState } from "react";
import { Download, Sparkles, X } from "lucide-react";
import {
  isCapacitorNative,
  shouldShowApkUpdateBanner,
} from "@/lib/capacitorClient";

const LATEST_APK_VERSION = 4;
const APK_DOWNLOAD_URL = "/downloads/rijalul-fazr-v3.apk";
const TWA_PACKAGE_REFERRER = "android-app://bond.rijalul_fazr.app";
const TWA_STORAGE_KEY = "rf_is_twa";
const TWA_SESSION_KEY = "rf_twa_session";
const APK_VERSION_STORAGE_KEY = "rf_apk_version";
const DISMISS_SESSION_KEY = "rf_apk_update_dismissed_v4";

/**
 * Detects whether the user is running inside an older Android APK (`v1`–`v3`)
 * and offers a 1-tap APK download to upgrade to `v1.1.3` (`?apk=4`).
 * Regular browsers, web-PWAs, and latest native APK users never see this banner.
 */
export function TwaUpdateBanner() {
  const [visible, setVisible] = useState(false);
  const [downloadStarted, setDownloadStarted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    let active = true;

    queueMicrotask(() => {
      if (!active || typeof window === "undefined") return;

      try {
        const params = new URLSearchParams(window.location.search);
        const apkParam = Number(params.get("apk") || "0");
        const capacitorNative = isCapacitorNative();
        const displayModeStandalone = Boolean(
          window.matchMedia?.("(display-mode: standalone)")?.matches ||
            window.matchMedia?.("(display-mode: fullscreen)")?.matches
        );
        const fromTwaReferrer = document.referrer.startsWith(
          TWA_PACKAGE_REFERRER
        );

        if (apkParam > 0) {
          params.delete("apk");
          const nextQuery = params.toString();
          const cleanUrl = `${window.location.pathname}${
            nextQuery ? `?${nextQuery}` : ""
          }${window.location.hash}`;
          window.history.replaceState(null, "", cleanUrl);
        }

        // Only record app session markers inside actual native/TWA shells so
        // Chrome/Brave regular browser localStorage is never poisoned.
        if (capacitorNative) {
          window.localStorage.setItem(TWA_STORAGE_KEY, "1");
          if (apkParam > 0) {
            window.localStorage.setItem(
              APK_VERSION_STORAGE_KEY,
              String(apkParam)
            );
          }
        } else if (
          fromTwaReferrer ||
          (apkParam > 0 && displayModeStandalone)
        ) {
          window.sessionStorage.setItem(TWA_SESSION_KEY, "1");
          if (apkParam > 0) {
            window.sessionStorage.setItem(
              APK_VERSION_STORAGE_KEY,
              String(apkParam)
            );
          }
        } else if (!displayModeStandalone) {
          // Clean up any legacy TWA marker leaked into a regular browser tab.
          window.localStorage.removeItem(TWA_STORAGE_KEY);
          window.localStorage.removeItem(APK_VERSION_STORAGE_KEY);
          window.sessionStorage.removeItem(TWA_SESSION_KEY);
        }

        const sessionTwaFlag =
          window.sessionStorage.getItem(TWA_SESSION_KEY) === "1";
        const knownVersion = capacitorNative
          ? Number(window.localStorage.getItem(APK_VERSION_STORAGE_KEY) || "0")
          : Number(
              window.sessionStorage.getItem(APK_VERSION_STORAGE_KEY) || "0"
            );
        const effectiveVersion = apkParam > 0 ? apkParam : knownVersion;
        const dismissed =
          window.sessionStorage.getItem(DISMISS_SESSION_KEY) === "1";

        if (
          shouldShowApkUpdateBanner({
            capacitorNative,
            displayModeStandalone,
            fromTwaReferrer,
            sessionTwaFlag,
            knownVersion: effectiveVersion,
            latestVersion: LATEST_APK_VERSION,
            dismissed,
          })
        ) {
          setVisible(true);
        }
      } catch {
        // Storage can throw in restricted contexts; never block the dashboard.
      }
    });

    return () => {
      active = false;
    };
  }, []);

  if (!visible) return null;

  function handleDismiss() {
    try {
      window.sessionStorage.setItem(DISMISS_SESSION_KEY, "1");
    } catch {
      // Ignore storage errors.
    }
    setVisible(false);
  }

  return (
    <div className="rf-today-scope bg-[var(--paper)] px-4 pt-3 sm:px-6">
      <div className="mx-auto max-w-[1100px]">
        <section
          role="region"
          aria-label="অ্যাপ আপডেট"
          className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand)] text-[var(--on-brand)]">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--ink)]">
                  অ্যাপের নতুন ভার্সন এসেছে (v1.1.3)
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--ink-muted)]">
                  {downloadStarted
                    ? "ডাউনলোড শুরু হয়েছে — শেষ হলে ফোনের নোটিফিকেশন বা Files/Downloads ফোল্ডার থেকে ফাইলটি খুলে ইনস্টল করুন।"
                    : "ব্রাউজার ছাড়াই সরাসরি নেটিভ অ্যাপ অভিজ্ঞতা ও দ্রুত লোডিং পেতে আপডেট করে নিন।"}
                </p>
              </div>
            </div>

            <div className="flex w-full flex-nowrap items-center gap-1.5 sm:w-auto sm:gap-2">
              <a
                href={APK_DOWNLOAD_URL}
                download="rijalul-fazr-v3.apk"
                onClick={() => {
                  setDownloadStarted(true);
                  setShowHelp(true);
                }}
                className="inline-flex min-h-10 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--brand)] px-3 py-2 text-[12px] font-semibold whitespace-nowrap text-[var(--on-brand)] shadow-[var(--shadow-brand)] transition-opacity hover:opacity-95 sm:flex-initial sm:px-4 sm:text-[13px]"
              >
                <Download className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span>আপডেট করুন (৩.৪ MB)</span>
              </a>
              <button
                type="button"
                onClick={() => setShowHelp((prev) => !prev)}
                className="inline-flex !min-h-10 !min-w-0 shrink-0 items-center whitespace-nowrap rounded-full border border-[var(--line-strong)] bg-[var(--surface-quiet)] px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] sm:px-3 sm:text-[12px]"
              >
                {showHelp ? "সহায়তা লুকান" : "ইনস্টল সমস্যা?"}
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="আপডেট বার্তা বন্ধ করুন"
                className="flex !min-h-9 !min-w-9 h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--line-strong)] text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-quiet)] hover:text-[var(--ink)] sm:!min-h-10 sm:!min-w-10 sm:h-10 sm:w-10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {showHelp && (
            <div className="mt-3 space-y-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-quiet)] p-3 text-[12px] leading-relaxed text-[var(--ink-muted)]">
              <p className="font-semibold text-[var(--ink)]">
                ‘App not installed’ দেখালে যা করবেন (আপনার হিসাব সম্পূর্ণ নিরাপদ থাকবে):
              </p>
              <p>
                ১. আগের <strong className="text-[var(--ink)]">রিজালুল-ফজর</strong> অ্যাপটি
                আগে <strong className="text-[var(--ink)]">Uninstall</strong> করুন, এরপর
                ডাউনলোড করা <code className="text-[var(--ink)]">rijalul-fazr-v3.apk</code>{" "}
                নতুন করে ইনস্টল করুন।
              </p>
              <p>
                ২. ইনস্টল ব্লক দেখালে ফোনের <strong className="text-[var(--ink)]">Files / Downloads</strong>{" "}
                অ্যাপ থেকে খুলুন এবং <strong className="text-[var(--ink)]">Install unknown apps</strong>{" "}
                অনুমতি চালু করুন (Samsung ফোনে Auto Blocker সাময়িক বন্ধ রাখুন)।
              </p>
              <p>
                ৩. তবু সমস্যা হলে সরাসরি Chrome ব্রাউজারে{" "}
                <strong className="text-[var(--ink)]">rijalul-fazr.bond</strong> খুলে ⋮ মেনু →{" "}
                <strong className="text-[var(--ink)]">Install app</strong> চাপুন।
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
