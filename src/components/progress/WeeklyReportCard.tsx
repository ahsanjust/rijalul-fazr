"use client";

import { memo } from "react";
import { CalendarCheck2, Minus, TrendingDown, TrendingUp } from "lucide-react";
import type { AnalyticsDayDetail } from "@/app/api/analytics/route";
import { toBanglaNumber } from "@/lib/scoring";
import { computeWeeklyReport } from "@/lib/weeklyReport";
import { MAX_DAILY_POINTS, type MonthlyProgressAnalytics } from "@/types/amal";

interface WeeklyReportCardProps {
  month: string;
  todayStr: string;
  days: MonthlyProgressAnalytics["days"];
  dayDetails: Record<string, AnalyticsDayDetail>;
}

export const WeeklyReportCard = memo(function WeeklyReportCard({
  month,
  todayStr,
  days,
  dayDetails,
}: WeeklyReportCardProps) {
  const anchor =
    todayStr && todayStr.startsWith(month)
      ? todayStr
      : days[days.length - 1]?.date ?? "";
  const report = computeWeeklyReport(days, dayDetails, anchor);

  if (!report) return null;

  const { current, hasPreviousComparison, avgPointsDelta } = report;
  const DeltaIcon =
    avgPointsDelta > 0 ? TrendingUp : avgPointsDelta < 0 ? TrendingDown : Minus;

  return (
    <section
      aria-label="সাপ্তাহিক রিপোর্ট"
      className="surface rounded-2xl p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div>
          <p className="eyebrow mb-0.5">
            <span className="eyebrow-rule" aria-hidden="true" />
            <span>শেষ ৭ দিন</span>
          </p>
          <h2 className="text-base font-semibold tracking-tight text-text sm:text-lg">
            {report.headlineBn}
          </h2>
          <p className="mt-0.5 text-[12px] text-muted sm:text-[13px]">
            {report.subtextBn}
          </p>
        </div>

        {hasPreviousComparison && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tabular-nums sm:text-[12px] ${
              avgPointsDelta > 0
                ? "border-accent-line bg-accent-soft text-accent"
                : avgPointsDelta < 0
                  ? "border-warning/35 bg-warning-bg text-warning"
                  : "border-border bg-surface-2 text-muted"
            }`}
          >
            <DeltaIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {avgPointsDelta > 0
              ? `+${toBanglaNumber(avgPointsDelta)} পয়েন্ট/দিন`
              : avgPointsDelta < 0
                ? `${toBanglaNumber(avgPointsDelta)} পয়েন্ট/দিন`
                : "গত সপ্তাহের সমান"}
          </span>
        )}
      </div>

      <dl className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          {
            label: "ফজর আদায়",
            value: `${toBanglaNumber(current.fajrDays)}/${toBanglaNumber(
              current.daysInWindow
            )} দিন`,
          },
          {
            label: "পূর্ণ ৫ ওয়াক্ত",
            value: `${toBanglaNumber(current.fullDays)} দিন`,
          },
          {
            label: "সাপ্তাহিক গড়",
            value: `${toBanglaNumber(current.avgPoints)}/${toBanglaNumber(
              MAX_DAILY_POINTS
            )}`,
          },
          {
            label: "মোট পয়েন্ট",
            value: `${toBanglaNumber(current.totalPoints)}`,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-border bg-surface-2 px-3 py-2.5"
          >
            <dt className="flex items-center gap-1.5 text-[11px] text-text-3 sm:text-[12px]">
              <CalendarCheck2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>{stat.label}</span>
            </dt>
            <dd className="mt-1 text-base font-semibold tabular-nums text-text sm:text-lg">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
});
