import { memo } from "react";
import { CalendarCheck2, Flame, Target, Trophy } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";

import { MAX_DAILY_POINTS } from "@/types/amal";

interface StatsGridProps {
  monthlyAveragePoints: number;
  monthlyAveragePercent: number;
  fullDaysCount: number;
  currentFajrStreak: number;
  bestFajrStreak: number;
  fajrGoalDays: number;
  loggedDaysCount: number;
}

export const StatsGrid = memo(function StatsGrid({
  monthlyAveragePoints,
  monthlyAveragePercent,
  fullDaysCount,
  currentFajrStreak,
  bestFajrStreak,
  fajrGoalDays,
  loggedDaysCount,
}: StatsGridProps) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      <div className="mb-card p-3.5 sm:p-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a]">
          <Target className="h-5 w-5" />
        </div>
        <p className="mt-3 text-xl font-bold text-[#1a241d] sm:text-2xl">
          {toBanglaNumber(monthlyAveragePoints)}/{toBanglaNumber(MAX_DAILY_POINTS)}
        </p>
        <p className="mt-0.5 text-xs font-medium text-[#667068]">
          মাসিক গড় পয়েন্ট ({toBanglaNumber(monthlyAveragePercent)}%)
        </p>
      </div>

      <div className="mb-card p-3.5 sm:p-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-[#c59b27]">
          <Trophy className="h-5 w-5" />
        </div>
        <p className="mt-3 text-xl font-bold text-[#1a241d] sm:text-2xl">
          {toBanglaNumber(fullDaysCount)} দিন
        </p>
        <p className="mt-0.5 text-xs font-medium text-[#667068]">
          পূর্ণ দিন (৫/৫ ওয়াক্ত)
        </p>
      </div>

      <div className="mb-card p-3.5 sm:p-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
          <Flame className="h-5 w-5" />
        </div>
        <p className="mt-3 text-xl font-bold text-[#1a241d] sm:text-2xl">
          {toBanglaNumber(currentFajrStreak)} দিন
        </p>
        <p className="mt-0.5 text-xs font-medium text-[#667068]">
          রিজালুল-ফজর স্ট্রিক
        </p>
        <p className="mt-1 text-[11px] text-[#667068]">
          সর্বোচ্চ {toBanglaNumber(bestFajrStreak)} দিন · লক্ষ্য{" "}
          {toBanglaNumber(fajrGoalDays)} দিন
        </p>
      </div>

      <div className="mb-card p-3.5 sm:p-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
          <CalendarCheck2 className="h-5 w-5" />
        </div>
        <p className="mt-3 text-xl font-bold text-[#1a241d] sm:text-2xl">
          {toBanglaNumber(loggedDaysCount)} দিন
        </p>
        <p className="mt-0.5 text-xs font-medium text-[#667068]">
          হিসাব রাখা দিন
        </p>
      </div>
    </div>
  );
});
