"use client";

import { useEffect, useState } from "react";
import { Download, Sparkles, X } from "lucide-react";

const LATEST_APK_VERSION = 2;
const APK_DOWNLOAD_URL = "/downloads/rijalul-fazr-v2.apk";
const TWA_PACKAGE_REFERRER = "android-app://bond.rijalul_fazr.app";
const TWA_STORAGE_KEY = "rf_is_twa";
const APK_VERSION_STORAGE_KEY = "rf_apk_version";
const DISMISS_SESSION_KEY = "rf_apk_update_dismissed_v2";

/**
 * Detects whether the user is running inside an older Android TWA APK (`v1`)
 * and offers a 1-tap APK download to upgrade to `v2` (which launches with `?apk=2`).
 * Regular browser & web-PWA users never see this banner.
 */
export function TwaUpdateBanner() {
  const [visible, setVisible] = useState(false);
  const [downloadStarted, setDownloadStarted] = useState(false);

  useEffect(() => {
    let active = true;

    queueMicrotask(() => {
      if (!active || typeof window === "undefined") return;

      try {
        const params = new URLSearchParams(window.location.search);
        const apkParam = Number(params.get("apk") || "0");

        if (apkParam >= LATEST_APK_VERSION) {
          window.localStorage.setItem(TWA_STORAGE_KEY, "1");
          window.localStorage.setItem(
            APK_VERSION_STORAGE_KEY,
            String(apkParam)
          );
          params.delete("apk");
          const nextQuery = params.toString();
          const cleanUrl = `${window.location.pathname}${
            nextQuery ? `?${nextQuery}` : ""
          }${window.location.hash}`;
          window.history.replaceState(null, "", cleanUrl);
          return;
        }

        const fromTwaReferrer = document.referrer.startsWith(
          TWA_PACKAGE_REFERRER
        );
        if (fromTwaReferrer) {
          window.localStorage.setItem(TWA_STORAGE_KEY, "1");
        }

        const isTwa =
          fromTwaReferrer ||
          window.localStorage.getItem(TWA_STORAGE_KEY) === "1";
        const knownVersion = Number(
          window.localStorage.getItem(APK_VERSION_STORAGE_KEY) || "0"
        );
        const dismissed =
          window.sessionStorage.getItem(DISMISS_SESSION_KEY) === "1";

        if (isTwa && knownVersion < LATEST_APK_VERSION && !dismissed) {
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
    <div className="mx-auto max-w-[1360px] px-4 pt-3 sm:px-8">
      <section
        role="region"
        aria-label="অ্যাপ আপডেট"
        className="surface flex flex-col gap-3 border-accent-line bg-accent-soft/75 p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-ink">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-text">
              অ্যাপের নতুন আপডেট এসেছে (v1.0.1)
            </p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
              {downloadStarted
                ? "ডাউনলোড শুরু হয়েছে — শেষ হলে ফোনের নোটিফিকেশন থেকে ফাইলটি খুলে ‘Update’ চাপুন।"
                : "নতুন অ্যাপ আইকন ও অফলাইন উন্নতি পেতে এক ক্লিকেই আপডেট করে নিন।"}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
          <a
            href={APK_DOWNLOAD_URL}
            download="rijalul-fazr-v2.apk"
            onClick={() => setDownloadStarted(true)}
            className="button button-primary min-h-10 px-4 py-2 text-[13px] whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            আপডেট করুন (১.৫ MB)
          </a>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="আপডেট বার্তা বন্ধ করুন"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border text-muted transition-colors hover:bg-surface hover:text-text"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
