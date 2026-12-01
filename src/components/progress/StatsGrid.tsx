import { memo } from "react";
import { toBanglaNumber } from "@/lib/scoring";
import { MAX_DAILY_POINTS } from "@/types/amal";

interface StatsGridProps {
  monthlyAveragePoints: number;
  monthlyAveragePercent: number;
  monthlyTotalPoints: number;
  monthlyQazaCount: number;
  fullDaysCount: number;
  loggedDaysCount: number;
}

export const StatsGrid = memo(function StatsGrid({
  monthlyAveragePoints,
  monthlyAveragePercent,
  monthlyTotalPoints,
  monthlyQazaCount,
  fullDaysCount,
  loggedDaysCount,
}: StatsGridProps) {
  return (
    <section className="surface" aria-label="মাসিক সারসংক্ষেপ">
      <dl className="grid grid-cols-2 divide-x divide-y divide-border md:grid-cols-4 md:divide-y-0">
        <div className="p-4 sm:p-5">
          <dt className="text-sm text-muted">মাসিক গড়</dt>
          <dd className="mt-1 text-2xl font-semibold">{toBanglaNumber(monthlyAveragePoints)}/{toBanglaNumber(MAX_DAILY_POINTS)}</dd>
          <dd className="mt-1 text-sm text-accent">{toBanglaNumber(monthlyAveragePercent)}%</dd>
        </div>
        <div className="p-4 sm:p-5">
          <dt className="text-sm text-muted">হিসাব রাখা দিন</dt>
          <dd className="mt-1 text-2xl font-semibold">{toBanglaNumber(loggedDaysCount)} দিন</dd>
          <dd className="mt-1 text-sm text-muted">পাঁচ ওয়াক্ত পূর্ণ: {toBanglaNumber(fullDaysCount)} দিন</dd>
        </div>
        <div className="p-4 sm:p-5">
          <dt className="text-sm text-muted">মাসিক মোট পয়েন্ট</dt>
          <dd className="mt-1 text-2xl font-semibold">{toBanglaNumber(monthlyTotalPoints)}</dd>
          <dd className="mt-1 text-sm text-muted">প্রতিদিন সর্বোচ্চ {toBanglaNumber(MAX_DAILY_POINTS)}</dd>
        </div>
        <div className="p-4 sm:p-5">
          <dt className="text-sm text-muted">কাজা নামাজ</dt>
          <dd className="mt-1 text-2xl font-semibold">{toBanglaNumber(monthlyQazaCount)} ওয়াক্ত</dd>
          <dd className="mt-1 text-sm text-muted">এই মাসের হিসাবে</dd>
        </div>
      </dl>
    </section>
  );
});
