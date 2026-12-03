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
    <section className="border-t border-border pt-7" aria-label="মাসিক সারসংক্ষেপ">
      <dl className="grid grid-cols-2 gap-6 md:grid-cols-4">
        <div>
          <dt className="text-[12px] uppercase tracking-wider text-text-3">মাসিক গড়</dt>
          <dd className="mt-1.5 text-2xl font-semibold tabular-nums text-text">
            {toBanglaNumber(monthlyAveragePoints)}/{toBanglaNumber(MAX_DAILY_POINTS)}
          </dd>
          <dd className="mt-0.5 text-sm font-semibold tabular-nums text-accent">
            {toBanglaNumber(monthlyAveragePercent)}%
          </dd>
        </div>
        <div>
          <dt className="text-[12px] uppercase tracking-wider text-text-3">হিসাব রাখা দিন</dt>
          <dd className="mt-1.5 text-2xl font-semibold tabular-nums text-text">
            {toBanglaNumber(loggedDaysCount)} দিন
          </dd>
          <dd className="mt-0.5 text-sm text-muted tabular-nums">
            পূর্ণ দিন: {toBanglaNumber(fullDaysCount)}
          </dd>
        </div>
        <div>
          <dt className="text-[12px] uppercase tracking-wider text-text-3">মাসিক মোট পয়েন্ট</dt>
          <dd className="mt-1.5 text-2xl font-semibold tabular-nums text-text">
            {toBanglaNumber(monthlyTotalPoints)}
          </dd>
          <dd className="mt-0.5 text-sm text-muted tabular-nums">
            দৈনিক সর্বোচ্চ {toBanglaNumber(MAX_DAILY_POINTS)}
          </dd>
        </div>
        <div>
          <dt className="text-[12px] uppercase tracking-wider text-text-3">কাজা নামাজ</dt>
          <dd className="mt-1.5 text-2xl font-semibold tabular-nums text-text">
            {toBanglaNumber(monthlyQazaCount)} ওয়াক্ত
          </dd>
          <dd className="mt-0.5 text-sm text-muted">এই মাসের হিসাবে</dd>
        </div>
      </dl>
    </section>
  );
});
