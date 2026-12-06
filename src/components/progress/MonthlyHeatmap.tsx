"use client";

import { memo, useState } from "react";
import { formatBanglaDateHeader, toBanglaNumber } from "@/lib/scoring";
import {
  EXTRA_AMAL_METADATA,
  MAX_DAILY_POINTS,
  PRAYER_METADATA,
  PRAYER_STATUS_LABELS,
} from "@/types/amal";
import type { AnalyticsDayDetail } from "@/app/api/analytics/route";

interface MonthlyHeatmapProps {
  month: string;
  days: Array<{
    date: string;
    completedCount: number;
    score: number;
    fajrDone: boolean;
  }>;
  dayDetails: Record<string, AnalyticsDayDetail>;
  todayStr?: string;
}

function getInitialSelection(
  days: MonthlyHeatmapProps["days"],
  todayStr?: string
): string | null {
  if (todayStr && days.some((day) => day.date === todayStr)) {
    return todayStr;
  }
  return days[0]?.date ?? null;
}

/**
 * Theme-adaptive heatmap tone scale so empty/low days blend gently in both
 * light and dark themes (no blinding white squares on dark canvas).
 */
function getThemeHeatmapTone(completedCount: number): string {
  if (completedCount <= 0) {
    return "border-border bg-surface-2 text-text-3";
  }
  if (completedCount === 1) {
    return "border-accent/25 bg-accent/15 text-text";
  }
  if (completedCount === 2) {
    return "border-accent/35 bg-accent/25 text-text";
  }
  if (completedCount === 3) {
    return "border-accent/55 bg-accent/45 text-text";
  }
  if (completedCount === 4) {
    return "border-accent/80 bg-accent/75 text-accent-ink";
  }
  return "border-accent bg-accent text-accent-ink";
}

const LEGEND_STEPS = [
  { count: 0, label: "০" },
  { count: 1, label: "১" },
  { count: 2, label: "২" },
  { count: 3, label: "৩" },
  { count: 4, label: "৪" },
  { count: 5, label: "৫ ওয়াক্ত" },
];

const WEEK_HEADERS = ["শনি", "রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র"];

export const MonthlyHeatmap = memo(function MonthlyHeatmap({
  month,
  days,
  dayDetails,
  todayStr,
}: MonthlyHeatmapProps) {
  const [selectedDate, setSelectedDate] = useState<string | null>(() =>
    getInitialSelection(days, todayStr)
  );

  // Determine Saturday-first offset for day 1 of the month
  const [y, m] = month.split("-").map(Number);
  const firstDayUtc = new Date(Date.UTC(y, m - 1, 1, 12, 0, 0)).getUTCDay();
  const leadingEmpty = (firstDayUtc + 1) % 7;

  const activeDetail = selectedDate ? dayDetails[selectedDate] : undefined;
  const selectedHeader = selectedDate
    ? formatBanglaDateHeader(selectedDate)
    : null;

  return (
    <section className="surface rounded-2xl p-5 sm:p-6">
      <p className="eyebrow mb-1">
        <span className="eyebrow-rule" aria-hidden="true" />
        <span>প্রতিদিনের ৫ ওয়াক্ত</span>
      </p>
      <h2 className="section-title">মাসিক আমলের চিত্র</h2>
      <p className="mt-1 text-sm text-muted">
        যেকোনো দিনে ট্যাপ করে সেই দিনের ৫ ওয়াক্তের হিসাব দেখুন
      </p>

      <div className="mx-auto mt-4 w-full max-w-[460px]">
        <div className="grid grid-cols-7 gap-1.5 text-center sm:gap-2">
          {WEEK_HEADERS.map((label) => (
            <div
              key={label}
              className="pb-1 text-[12px] font-semibold text-text-3"
            >
              {label}
            </div>
          ))}

          {Array.from({ length: leadingEmpty }).map((_, idx) => (
            <div key={`empty-${idx}`} className="h-10 sm:h-11" />
          ))}

          {days.map((item) => {
            const dayNumber = Number(item.date.slice(8, 10));
            const isSelected = selectedDate === item.date;
            const isToday = todayStr === item.date;
            const colorCls = getThemeHeatmapTone(item.completedCount);

            return (
              <button
                key={item.date}
                type="button"
                onClick={() => setSelectedDate(item.date)}
                aria-pressed={isSelected}
                aria-label={`${formatBanglaDateHeader(item.date).dateBn}${isToday ? ", আজ" : ""}, ${toBanglaNumber(item.completedCount)}/৫ ওয়াক্ত সম্পন্ন`}
                className={`relative flex h-10 min-w-0 items-center justify-center rounded-xl border text-[14px] font-semibold tabular-nums transition-all sm:h-11 sm:text-[15px] ${colorCls} ${
                  isSelected
                    ? "ring-2 ring-accent ring-offset-2 ring-offset-surface"
                    : "hover:opacity-90"
                }`}
                style={{ minHeight: "40px", minWidth: 0 }}
              >
                {toBanglaNumber(dayNumber)}
                {isToday && (
                  <span className="absolute bottom-1 h-1 w-1 rounded-full bg-current opacity-80" />
                )}
              </button>
            );
          })}
        </div>

        {/* Theme-matched Legend */}
        <div className="mt-4 flex flex-wrap items-center justify-end gap-x-3 gap-y-1.5 text-[11px] text-muted sm:text-[12px]">
          {LEGEND_STEPS.map((step) => (
            <span key={step.count} className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className={`h-3.5 w-3.5 rounded border ${getThemeHeatmapTone(
                  step.count
                )}`}
              />
              <span>{step.label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Selected day detail preview — full readable status pills (no truncation) */}
      {selectedHeader && (
        <div className="mt-5 rounded-xl border border-border bg-surface-2 p-4">
          <div className="flex flex-col gap-1 text-sm font-semibold text-text sm:flex-row sm:items-center sm:justify-between">
            <span>
              {selectedHeader.weekdayBn}, {selectedHeader.dateBn}
            </span>
            <span className="tabular-nums text-accent">
              {activeDetail
                ? `${toBanglaNumber(activeDetail.points)}/${toBanglaNumber(MAX_DAILY_POINTS)} পয়েন্ট (${toBanglaNumber(activeDetail.score)}%) · ${toBanglaNumber(activeDetail.completedCount)}/৫ ওয়াক্ত`
                : "কোনো হিসাব রাখা হয়নি"}
            </span>
          </div>

          {activeDetail && (
            <>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {PRAYER_METADATA.map((meta) => {
                  const status = activeDetail.statuses[meta.key];
                  const info = PRAYER_STATUS_LABELS[status];
                  return (
                    <div
                      key={meta.key}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-[12px] font-medium sm:block sm:px-2 sm:text-center ${info.pillClass}`}
                    >
                      <p className="font-semibold">{meta.labelBn}</p>
                      <p className="text-[12px] sm:mt-0.5">{info.labelBn}</p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {EXTRA_AMAL_METADATA.map((item) => {
                  const done = Boolean(activeDetail.extras?.[item.key]);
                  return (
                    <span
                      key={item.key}
                      className={`rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${
                        done
                          ? "border-accent-line bg-accent-soft text-accent"
                          : "border-border bg-surface text-muted"
                      }`}
                    >
                      {item.labelBn} {done ? "✓" : "✕"}
                    </span>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
});
