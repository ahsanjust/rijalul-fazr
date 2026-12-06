"use client";

import { memo, useEffect, useState, useSyncExternalStore } from "react";
import { Bookmark, HelpCircle, Smartphone } from "lucide-react";
import {
  detectInstallPlatform,
  getInstallSnapshot,
  InstallPlatform,
  subscribeInstallState,
  triggerNativeInstallPrompt,
} from "@/lib/pwaInstall";
import { ScoringGuideModal } from "@/components/ScoringGuideModal";
import { DialogShell } from "@/components/ui";
import { toBanglaNumber } from "@/lib/scoring";
import { MAX_DAILY_POINTS } from "@/types/amal";

const PLATFORM_GUIDE_COPY: Record<
  InstallPlatform,
  { buttonLabel: string; modalTitle: string; steps: string[] }
> = {
  ios: {
    buttonLabel: "হোম স্ক্রিনে যোগ করার নিয়ম",
    modalTitle: "iPhone / iPad-এ হোম স্ক্রিনে যোগ করুন",
    steps: [
      "১. Safari ব্রাউজারের নিচে শেয়ার আইকন (বক্সের ভেতর তীর চিহ্ন ↑) চাপুন।",
      "২. নিচে স্ক্রল করে 'Add to Home Screen' সিলেক্ট করুন।",
      "৩. উপরে ডানে 'Add' চাপলেই ফোনের হোম স্ক্রিনে অ্যাপ আইকন চলে আসবে।",
    ],
  },
  android_chromium: {
    buttonLabel: "হোম স্ক্রিনে যোগ করার নিয়ম",
    modalTitle: "Android Chrome-এ ইনস্টল করুন",
    steps: [
      "১. উপরের ডান কোণায় ব্রাউজারের ৩-ডট (⋮) মেনু খুলুন।",
      "২. 'Install app' অথবা 'Add to Home screen' অপশনটি বেছে নিন।",
      "৩. নিশ্চিত করলে ফোনের হোম স্ক্রিনে আলাদা অ্যাপ হিসেবে যুক্ত হয়ে যাবে।",
    ],
  },
  android_firefox: {
    buttonLabel: "হোম স্ক্রিনে যোগ করার নিয়ম",
    modalTitle: "Android Firefox-এ ইনস্টল করুন",
    steps: [
      "১. নিচের বা উপরের ৩-ডট (⋮) ব্রাউজার মেনু খুলুন।",
      "২. 'Install' অথবা 'Add app to Home screen' চাপুন।",
    ],
  },
  desktop_chromium: {
    buttonLabel: "অ্যাপ ইনস্টল করার নিয়ম",
    modalTitle: "ডেস্কটপ Chrome / Edge-এ অ্যাপ ইনস্টল",
    steps: [
      "১. ব্রাউজারের অ্যাড্রেস বারের ডান পাশে থাকা ইনস্টল আইকন (⊕ বা কম্পিউটার আইকন) ক্লিক করুন।",
      "২. অথবা ব্রাউজার মেনু (⋮) থেকে 'Cast, save, and share → Install রিজালুল-ফজর' বেছে নিন।",
    ],
  },
  desktop_other: {
    buttonLabel: "বুকমার্ক ও অ্যাপ তথ্য",
    modalTitle: "এই ব্রাউজার সম্পর্কে তথ্য",
    steps: [
      "• ডেস্কটপ Firefox সহ কিছু ব্রাউজারে ওয়েবসাইট সরাসরি অ্যাপ হিসেবে ইনস্টল করার সুবিধা নেই—তাই 'Ctrl+D' চেপে বুকমার্ক করে রাখাই সবচেয়ে সহজ।",
      "• আপনি চাইলে ফোনের Chrome বা Safari ব্রাউজারে, কিংবা কম্পিউটারের Chrome/Edge-এ এই ঠিকানাটি খুলে সরাসরি হোম স্ক্রিন অ্যাপ হিসেবে ইনস্টল করতে পারবেন।",
    ],
  },
};

interface InstallAndGuideCardProps {
  embedded?: boolean;
}

export const InstallAndGuideCard = memo(function InstallAndGuideCard({
  embedded = false,
}: InstallAndGuideCardProps) {
  const installState = useSyncExternalStore(
    subscribeInstallState,
    getInstallSnapshot,
    () => "manual"
  );
  const [platform, setPlatform] = useState<InstallPlatform>("desktop_other");
  const [guideOpen, setGuideOpen] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      setPlatform(detectInstallPlatform(window.navigator.userAgent));
    });
  }, []);

  async function handleInstallClick() {
    const accepted = await triggerNativeInstallPrompt();
    if (!accepted && getInstallSnapshot() === "manual") {
      setInstallHelpOpen(true);
    }
  }

  const isStandalone = installState === "standalone";
  const copy = PLATFORM_GUIDE_COPY[platform];
  const supportsDirectInstallSurface = platform !== "desktop_other";

  const Wrapper = embedded ? "div" : "section";

  return (
    <>
      <Wrapper
        className={
          embedded
            ? "space-y-3 p-4 sm:p-5"
            : "surface space-y-3.5 rounded-2xl p-5 sm:p-6"
        }
      >
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <HelpCircle className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold text-text sm:text-base">
              {isStandalone ? "ক্যাম্পেইন নির্দেশিকা" : "ক্যাম্পেইন নির্দেশিকা ও অ্যাপ"}
            </h2>
            <p className="mt-0.5 text-[12px] text-muted sm:text-[13px]">
              {isStandalone
                ? `${toBanglaNumber(MAX_DAILY_POINTS)} পয়েন্টের হিসাব, ওজর ও কাজার নিয়মাবলি সহজে দেখে নিন`
                : supportsDirectInstallSurface
                  ? "পয়েন্টের হিসাব বুঝে নিন এবং ডিভাইসে অ্যাপ হিসেবে রাখুন"
                  : "পয়েন্টের হিসাব বুঝে নিন এবং দ্রুত অ্যাক্সেসের তথ্য দেখুন"}
            </p>
          </div>
        </div>

        <div className={`grid gap-2.5 ${isStandalone ? "" : "sm:grid-cols-2"}`}>
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="button border-accent-line bg-accent-soft px-3 py-2 text-[13px] font-semibold text-accent hover:opacity-90"
          >
            <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {toBanglaNumber(MAX_DAILY_POINTS)} পয়েন্ট নিয়মাবলি দেখুন
          </button>

          {!isStandalone &&
            (installState === "prompt" ? (
              <button
                type="button"
                onClick={() => void handleInstallClick()}
                className="button button-primary px-3 py-2 text-[13px] font-semibold"
              >
                <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                অ্যাপ ইনস্টল করুন
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setInstallHelpOpen(true)}
                className="button button-secondary px-3 py-2 text-[13px] font-semibold"
              >
                {supportsDirectInstallSurface ? (
                  <Smartphone className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                ) : (
                  <Bookmark className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                )}
                <span>{copy.buttonLabel}</span>
              </button>
            ))}
        </div>
      </Wrapper>

      {guideOpen && <ScoringGuideModal onClose={() => setGuideOpen(false)} />}

      {!isStandalone && installHelpOpen && (
        <DialogShell title={copy.modalTitle} onClose={() => setInstallHelpOpen(false)}>
          <div className="notice notice-info space-y-2 leading-relaxed">
            {copy.steps.map((step) => (
              <p key={step}>{step}</p>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setInstallHelpOpen(false)}
            className="button button-primary mt-4 w-full"
          >
            বুঝেছি
          </button>
        </DialogShell>
      )}
    </>
  );
});
