"use client";

import { memo, useState, useSyncExternalStore } from "react";
import { CheckCircle2, HelpCircle, Smartphone } from "lucide-react";
import { ScoringGuideModal } from "@/components/ScoringGuideModal";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const LISTENERS = new Set<() => void>();
let initialized = false;

function ensureListeners() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    for (const l of LISTENERS) l();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    for (const l of LISTENERS) l();
  });
}

function subscribeInstallState(listener: () => void): () => void {
  ensureListeners();
  LISTENERS.add(listener);
  return () => {
    LISTENERS.delete(listener);
  };
}

function getInstallSnapshot(): "standalone" | "prompt" | "manual" {
  if (typeof window === "undefined") return "manual";
  if (window.matchMedia?.("(display-mode: standalone)")?.matches) {
    return "standalone";
  }
  if (deferredPrompt) return "prompt";
  return "manual";
}

export const InstallAndGuideCard = memo(function InstallAndGuideCard() {
  const installState = useSyncExternalStore(
    subscribeInstallState,
    getInstallSnapshot,
    () => "manual"
  );
  const [guideOpen, setGuideOpen] = useState(false);

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    for (const l of LISTENERS) l();
  }

  return (
    <>
      <section className="mb-card space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#1a241d]">
              ক্যাম্পেইন গাইড ও মোবাইল অ্যাপ
            </h2>
            <p className="mt-0.5 text-xs text-[#667068]">
              ৪৫-পয়েন্ট সিস্টেম বুঝে নিন এবং হোম স্ক্রিনে অ্যাপ হিসেবে রাখুন
            </p>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#d8ebdf] bg-[#e7f3ec] px-3 py-2 text-xs font-semibold text-[#0e5b3a] transition-colors hover:bg-[#d7ecdf]"
          >
            <HelpCircle className="h-4 w-4" />
            ৪৫ পয়েন্ট নিয়মাবলি দেখুন
          </button>

          {installState === "standalone" ? (
            <div className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#d8ebdf] bg-[#faf8f3] px-3 py-2 text-xs font-semibold text-[#0e5b3a]">
              <CheckCircle2 className="h-4 w-4" />
              অ্যাপ হিসেবে ইনস্টল আছে ✓
            </div>
          ) : installState === "prompt" ? (
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#0e5b3a] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0b492e]"
            >
              <Smartphone className="h-4 w-4" />
              অ্যাপ ইনস্টল করুন
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-[#ebe6da] bg-[#faf8f3] px-3 py-2 text-[11px] leading-snug text-[#667068]">
              <Smartphone className="h-4 w-4 shrink-0 text-[#0e5b3a]" />
              <span>
                ইনস্টল করতে ব্রাউজার মেনু থেকে{" "}
                <strong className="text-[#1a241d]">Add to Home Screen</strong>{" "}
                চাপুন
              </span>
            </div>
          )}
        </div>
      </section>

      {guideOpen && <ScoringGuideModal onClose={() => setGuideOpen(false)} />}
    </>
  );
});
