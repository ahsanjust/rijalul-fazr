"use client";

import { memo, useEffect, useState, useSyncExternalStore } from "react";
import { Bookmark, CheckCircle2, HelpCircle, Info, Smartphone, X } from "lucide-react";
import {
  detectInstallPlatform,
  getInstallSnapshot,
  InstallPlatform,
  subscribeInstallState,
  triggerNativeInstallPrompt,
} from "@/lib/pwaInstall";
import { ScoringGuideModal } from "@/components/ScoringGuideModal";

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
      "• ডেস্কটপ Firefox সহ কিছু ব্রাউজারে ওয়েবসাইট সরাসরি অ্যাপ হিসেবে ইনস্টল করার বিল্ট-ইন সুবিধা থাকে না—এই ক্ষেত্রে 'Ctrl+D' চেপে বুকমার্ক করে রাখাই সবচেয়ে সহজ।",
      "• আপনি চাইলে ফোনের Chrome বা Safari ব্রাউজারে, কিংবা কম্পিউটারের Chrome/Edge-এ এই ঠিকানাটি ওপেন করে সরাসরি হোম স্ক্রিন অ্যাপ হিসেবে ইনস্টল করতে পারবেন।",
    ],
  },
};

export const InstallAndGuideCard = memo(function InstallAndGuideCard() {
  const installState = useSyncExternalStore(
    subscribeInstallState,
    getInstallSnapshot,
    () => "manual"
  );
  const [platform, setPlatform] = useState<InstallPlatform>("desktop_other");
  const [guideOpen, setGuideOpen] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);

  useEffect(() => {
    setPlatform(detectInstallPlatform(window.navigator.userAgent));
  }, []);

  async function handleInstallClick() {
    const accepted = await triggerNativeInstallPrompt();
    if (!accepted && getInstallSnapshot() === "manual") {
      setInstallHelpOpen(true);
    }
  }

  const copy = PLATFORM_GUIDE_COPY[platform];
  const supportsDirectInstallSurface = platform !== "desktop_other";

  return (
    <>
      <section className="mb-card space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#1a241d]">
              ক্যাম্পেইন গাইড ও অ্যাপ সুবিধা
            </h2>
            <p className="mt-0.5 text-xs text-[#667068]">
              {installState === "standalone"
                ? "৪৫-পয়েন্ট সিস্টেম দেখুন—অ্যাপটি বর্তমানে ইনস্টল করা আছে"
                : supportsDirectInstallSurface
                  ? "৪৫-পয়েন্ট সিস্টেম বুঝে নিন এবং ডিভাইসে অ্যাপ হিসেবে রাখুন"
                  : "৪৫-পয়েন্ট সিস্টেম বুঝে নিন এবং দ্রুত অ্যাক্সেসের তথ্য দেখুন"}
            </p>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#d8ebdf] bg-[#e7f3ec] px-3 py-2 text-xs font-semibold text-[#0e5b3a] transition-opacity hover:opacity-90"
          >
            <HelpCircle className="h-4 w-4 shrink-0" />
            ৪৫ পয়েন্ট নিয়মাবলি দেখুন
          </button>

          {installState === "standalone" ? (
            <div className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#d8ebdf] bg-[#faf8f3] px-3 py-2 text-xs font-semibold text-[#0e5b3a]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              অ্যাপ হিসেবে ইনস্টল আছে ✓
            </div>
          ) : installState === "prompt" ? (
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#0e5b3a] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0b492e]"
            >
              <Smartphone className="h-4 w-4 shrink-0" />
              অ্যাপ ইনস্টল করুন
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setInstallHelpOpen(true)}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#ebe6da] bg-[#faf8f3] px-3 py-2 text-xs font-semibold text-[#1a241d] transition-colors hover:bg-[#e7f3ec]"
            >
              {supportsDirectInstallSurface ? (
                <Smartphone className="h-4 w-4 shrink-0 text-[#0e5b3a]" />
              ) : (
                <Bookmark className="h-4 w-4 shrink-0 text-[#0e5b3a]" />
              )}
              <span>{copy.buttonLabel}</span>
            </button>
          )}
        </div>
      </section>

      {guideOpen && <ScoringGuideModal onClose={() => setGuideOpen(false)} />}

      {installHelpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          onClick={() => setInstallHelpOpen(false)}
        >
          <div
            className="mb-card w-full max-w-md p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a]">
                  <Info className="h-4 w-4" />
                </span>
                <h3
                  id="install-guide-title"
                  className="text-sm font-bold text-[#1a241d]"
                >
                  {copy.modalTitle}
                </h3>
              </div>
              <button
                type="button"
                aria-label="বন্ধ করুন"
                onClick={() => setInstallHelpOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#667068] hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3.5 space-y-2 rounded-2xl border border-[#ebe6da] bg-[#faf8f3] p-3.5 text-xs leading-relaxed text-[#1a241d]">
              {copy.steps.map((step) => (
                <p key={step}>{step}</p>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setInstallHelpOpen(false)}
              className="mt-4 w-full rounded-xl bg-[#0e5b3a] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0b492e]"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
});
