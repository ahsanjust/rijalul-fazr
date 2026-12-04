"use client";

import { memo, useState } from "react";
import {
  formatBanglaDateHeader,
  getHeatmapClassByCount,
  toBanglaNumber,
} from "@/lib/scoring";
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

const WEEK_HEADERS = ["শনি", "রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র"];

export const MonthlyHeatmap = memo(function MonthlyHeatmap({
  month,
  days,
  dayDetails,
  todayStr,
}: MonthlyHeatmapProps) {
  // The parent remounts this card per month (`key={month}`), so state is
  // initialised once with today's date when it belongs to the shown month.
  const [selectedDate, setSelectedDate] = useState<string | null>(() =>
    getInitialSelection(days, todayStr)
  );

  // Determine Saturday-first offset for day 1 of the month
  const [y, m] = month.split("-").map(Number);
  const firstDayUtc = new Date(Date.UTC(y, m - 1, 1, 12, 0, 0)).getUTCDay();
  // JS Sunday=0..Saturday=6 -> Saturday=0, Sunday=1..Friday=6
  const leadingEmpty = (firstDayUtc + 1) % 7;

  const activeDetail = selectedDate ? dayDetails[selectedDate] : undefined;
  const selectedHeader = selectedDate
    ? formatBanglaDateHeader(selectedDate)
    : null;

  return (
    <section className="h-full border-t border-border pt-6">
      <p className="eyebrow">
        <span className="eyebrow-rule" aria-hidden="true" />
        <span>প্রতিদিনের ৫ ওয়াক্ত</span>
      </p>
      <h2 className="section-title">মাসিক আমলের চিত্র</h2>
      <p className="mt-1 text-sm text-muted">
        যেকোনো দিনে ট্যাপ করে সেই দিনের ৫ ওয়াক্তের হিসাব দেখুন
      </p>

      <div className="mt-4 max-w-[460px]">
      <div className="grid grid-cols-7 gap-1.5 text-center sm:gap-2">
        {WEEK_HEADERS.map((label) => (
          <div
            key={label}
            className="pb-1 text-[12px] font-semibold text-muted"
          >
            {label}
          </div>
        ))}

        {Array.from({ length: leadingEmpty }).map((_, idx) => (
          <div key={`empty-${idx}`} className="h-11 sm:h-12" />
        ))}

        {days.map((item) => {
          const dayNumber = Number(item.date.slice(8, 10));
          const isSelected = selectedDate === item.date;
          const isToday = todayStr === item.date;
          const colorCls = getHeatmapClassByCount(item.completedCount);

          return (
            <button
              key={item.date}
              type="button"
              onClick={() => setSelectedDate(item.date)}
              aria-pressed={isSelected}
              aria-label={`${formatBanglaDateHeader(item.date).dateBn}${isToday ? ", আজ" : ""}, ${toBanglaNumber(item.completedCount)}/৫ ওয়াক্ত সম্পন্ন`}
              className={`relative flex h-11 items-center justify-center rounded-xl border text-[15px] font-semibold tabular-nums transition-all sm:h-12 sm:text-base ${colorCls} ${
                isSelected
                  ? "ring-2 ring-accent ring-offset-2 ring-offset-canvas"
                  : "hover:opacity-90"
              }`}
            >
              {toBanglaNumber(dayNumber)}
              {isToday && (
                <span className="absolute bottom-1 h-1 w-1 rounded-full bg-current opacity-75" />
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-x-3 gap-y-1.5 text-[12px] text-muted">
        <span className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="h-3.5 w-3.5 rounded border border-border bg-stone-100" />
          <span>০</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="h-3.5 w-3.5 rounded border border-emerald-200 bg-emerald-100" />
          <span>১–২</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="h-3.5 w-3.5 rounded border border-emerald-400 bg-emerald-300" />
          <span>৩</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="h-3.5 w-3.5 rounded border border-emerald-600 bg-emerald-500" />
          <span>৪</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="h-3.5 w-3.5 rounded border border-emerald-800 bg-emerald-700" />
          <span>৫ ওয়াক্ত</span>
        </span>
      </div>
      </div>

      {/* Selected day detail preview */}
      {selectedHeader && (
        <div className="mt-4 rounded-xl border border-border bg-surface-2 p-4">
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
              <div className="mt-3 grid grid-cols-5 gap-1.5">
                {PRAYER_METADATA.map((meta) => {
                  const status = activeDetail.statuses[meta.key];
                  const info = PRAYER_STATUS_LABELS[status];
                  return (
                    <div
                      key={meta.key}
                      className={`rounded-xl border px-1 py-2 text-center text-[12px] font-medium ${info.pillClass}`}
                    >
                      <p className="truncate font-semibold">{meta.labelBn}</p>
                      <p className="mt-0.5 truncate text-[12px]">
                        {info.labelBn}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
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
