"use client";

import { memo } from "react";
import { Flame } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";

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

  return (
    <section
      aria-label="ফজর ধারাবাহিকতা"
      className="surface rounded-2xl bg-gradient-to-br from-emerald-500/8 via-transparent to-amber-500/5 p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-text sm:text-lg">
            ফজরের ধারাবাহিকতা
          </h2>
          <p className="mt-0.5 text-[12px] text-muted sm:text-[13px]">
            লক্ষ্য: টানা {toBanglaNumber(goal)} দিন ·{" "}
            {remaining > 0
              ? `আর ${toBanglaNumber(remaining)} দিন বাকি`
              : "লক্ষ্য পূরণ হয়েছে ✓"}
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-accent-line bg-accent-soft px-2.5 py-1 text-[12px] font-semibold tabular-nums text-accent">
          <Flame className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
          {toBanglaNumber(streak)}/{toBanglaNumber(goal)} দিন
        </span>
      </div>

      <div className="mt-3">
        <div className="mb-1.5 flex items-center justify-between text-[12px] text-muted tabular-nums">
          <span>ক্যাম্পেইন অগ্রগতি</span>
          <span className="font-semibold text-accent">{toBanglaNumber(percent)}%</span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={goal}
          aria-valuenow={Math.min(streak, goal)}
          aria-label="ফজর ক্যাম্পেইন অগ্রগতি"
        >
          <div className="progress-fill" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border/70 pt-2.5 text-[12px] tabular-nums text-muted">
        <span>
          সর্বোচ্চ ধারা:{" "}
          <strong className="font-semibold text-text">
            টানা {toBanglaNumber(Math.max(0, bestFajrStreak))} দিন
          </strong>
        </span>
        <span>
          শেষ {toBanglaNumber(goal)} দিনে:{" "}
          <strong className="font-semibold text-text">
            {toBanglaNumber(Math.max(0, fajrCompletedInWindow))} দিন
          </strong>
        </span>
      </div>
    </section>
  );
});
