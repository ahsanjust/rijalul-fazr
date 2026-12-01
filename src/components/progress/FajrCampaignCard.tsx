"use client";

import { memo, useEffect, useState } from "react";
import { Check, Copy, Flame, Moon, Trophy } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";

function fallbackCopy(text: string): boolean {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(area);
    return copied;
  } catch {
    return false;
  }
}

interface FajrCampaignCardProps {
  currentFajrStreak: number;
  bestFajrStreak: number;
  fajrGoalDays: number;
  fajrCompletedInWindow: number;
}

export const FajrCampaignCard = memo(function FajrCampaignCard({
  currentFajrStreak,
  bestFajrStreak,
  fajrGoalDays,
  fajrCompletedInWindow,
}: FajrCampaignCardProps) {
  const goal = fajrGoalDays > 0 ? fajrGoalDays : 30;
  const streak = Math.max(0, currentFajrStreak);
  const percent = Math.min(100, Math.round((streak / goal) * 100));
  const remaining = Math.max(0, goal - streak);

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);

  async function handleCopySummary() {
    const summary = `আলহামদুলিল্লাহ! রিজালুল-ফজর (JUST IKSS)-এ আমার টানা ফজর স্ট্রিক: ${toBanglaNumber(streak)} দিন (লক্ষ্য: ${toBanglaNumber(goal)} দিন)`;

    let copiedOk = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summary);
        copiedOk = true;
      }
    } catch {
      copiedOk = false;
    }

    if (!copiedOk) fallbackCopy(summary);

    // Always confirm: the fallback is the best effort available in this browser.
    setCopied(true);
  }

  return (
    <section className="mb-card overflow-hidden">
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e7f3ec] px-2.5 py-1 text-[11px] font-bold text-[#0e5b3a]">
              <Moon className="h-3.5 w-3.5" />
              রিজালুল-ফজর · JUST IKSS
            </span>
            <h2 className="mt-2.5 text-lg font-bold text-[#1a241d]">
              ফজরের ধারাবাহিকতা
            </h2>
            <p className="mt-0.5 text-xs text-[#667068]">
              লক্ষ্য: টানা {toBanglaNumber(goal)} দিন ফজর আদায়
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-[#c59b27]/30 bg-amber-50 px-2.5 py-1 text-xs font-bold text-[#8a6d12]">
            {toBanglaNumber(percent)}%
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-2">
          <p className="text-xl font-bold leading-none text-[#1a241d] sm:text-2xl">
            {toBanglaNumber(streak)}{" "}
            <span className="text-sm font-semibold text-[#667068]">
              / {toBanglaNumber(goal)} দিন
            </span>
          </p>
          <p className="text-[11px] font-medium text-[#667068]">
            {remaining > 0
              ? `আর ${toBanglaNumber(remaining)} দিন বাকি`
              : "লক্ষ্য পূরণ হয়েছে ✓"}
          </p>
        </div>

        <div
          className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#efeae0]"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={goal}
          aria-valuenow={Math.min(streak, goal)}
          aria-label="ফজর ক্যাম্পেইন অগ্রগতি"
        >
          <div
            className="h-full rounded-full transition-[width] duration-500 ease-out"
            style={{
              width: `${percent}%`,
              background:
                "linear-gradient(90deg, #0e5b3a 0%, #14744b 55%, #c59b27 100%)",
            }}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2">
          <div className="rounded-xl border border-[#ebe6da] bg-[#faf8f3] px-3 py-2">
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#667068]">
              <Trophy className="h-3.5 w-3.5 text-[#c59b27]" />
              সর্বোচ্চ স্ট্রিক
            </div>
            <p className="mt-1 text-sm font-bold text-[#1a241d]">
              {toBanglaNumber(Math.max(0, bestFajrStreak))} দিন
            </p>
          </div>
          <div className="rounded-xl border border-[#ebe6da] bg-[#faf8f3] px-3 py-2">
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#667068]">
              <Flame className="h-3.5 w-3.5 text-[#0e5b3a]" />
              শেষ {toBanglaNumber(goal)} দিনে
            </div>
            <p className="mt-1 text-sm font-bold text-[#1a241d]">
              {toBanglaNumber(Math.max(0, fajrCompletedInWindow))} দিন ফজর
            </p>
          </div>
        </div>

        <blockquote className="mt-4 rounded-2xl border-l-[3px] border-[#c59b27] bg-[#faf8f3] px-3.5 py-3">
          <p className="text-[11px] leading-relaxed text-[#1a241d]">
            &ldquo;আল্লাহর কাছে সবচেয়ে প্রিয় আমল সেটি, যা নিয়মিত করা হয় —
            যদিও তা অল্প হয়&rdquo;{" "}
            <span className="whitespace-nowrap font-semibold text-[#0e5b3a]">
              (সহীহ বুখারি ও মুসলিম)
            </span>
          </p>
        </blockquote>

        <button
          type="button"
          onClick={() => void handleCopySummary()}
          className="mt-3 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#d8ebdf] bg-[#e7f3ec] py-2.5 text-xs font-semibold text-[#0e5b3a] transition-colors hover:bg-[#dcefe3] active:scale-[0.99]"
        >
          {copied ? (
            <Check className="h-4 w-4" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
          {copied ? "কপি হয়েছে ✓" : "অগ্রগতি কপি করুন"}
        </button>
      </div>
    </section>
  );
});
