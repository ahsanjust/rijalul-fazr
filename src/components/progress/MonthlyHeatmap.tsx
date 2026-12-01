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
    <section className="mb-card h-full p-4 sm:p-5">
      <h2 className="text-lg font-bold text-[#1a241d]">মাসের চিত্র</h2>
      <p className="mt-0.5 text-xs text-[#667068]">
        যেকোনো দিনে ট্যাপ করে সেই দিনের ৫ ওয়াক্তের হিসাব দেখুন
      </p>

      <div className="mt-4 overflow-x-auto pb-1" tabIndex={0} aria-label="মাসের দিন নির্বাচন; ছোট স্ক্রিনে পাশে সরান">
      <div className="grid min-w-[356px] grid-cols-7 gap-2 text-center sm:min-w-0">
        {WEEK_HEADERS.map((label) => (
          <div
            key={label}
            className="pb-1 text-[10px] font-semibold text-[#667068] sm:text-xs"
          >
            {label}
          </div>
        ))}

        {Array.from({ length: leadingEmpty }).map((_, idx) => (
          <div key={`empty-${idx}`} className="h-9 sm:h-10" />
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
              aria-label={`${formatBanglaDateHeader(item.date).dateBn}${isToday ? ", আজ" : ""}, ${toBanglaNumber(item.completedCount)}/৫ ওয়াক্ত সম্পন্ন`}
              className={`relative flex h-11 items-center justify-center rounded-lg border text-base font-semibold transition-colors sm:h-12 ${colorCls} ${
                isSelected
                  ? "ring-2 ring-[#c59b27] ring-offset-2 ring-offset-white"
                  : "hover:opacity-90"
              }`}
            >
              {toBanglaNumber(dayNumber)}
              {isToday && (
                <span className="absolute bottom-1 h-1 w-1 rounded-full bg-current opacity-70" />
              )}
            </button>
          );
        })}
      </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-1.5 text-[10px] text-[#667068] sm:text-[11px]">
        <span>কম</span>
        <span className="h-3.5 w-3.5 rounded border border-stone-200 bg-stone-100" />
        <span className="h-3.5 w-3.5 rounded border border-emerald-200 bg-emerald-100" />
        <span className="h-3.5 w-3.5 rounded border border-emerald-400 bg-emerald-300" />
        <span className="h-3.5 w-3.5 rounded border border-emerald-600 bg-emerald-500" />
        <span className="h-3.5 w-3.5 rounded border border-emerald-800 bg-emerald-700" />
        <span>বেশি</span>
      </div>

      {/* Selected day detail preview */}
      {selectedHeader && (
        <div className="mt-4 rounded-2xl border border-[#ebe6da] bg-[#faf8f3] p-3.5">
          <div className="flex flex-col gap-1 text-xs font-semibold text-[#1a241d] sm:flex-row sm:items-center sm:justify-between">
            <span>
              {selectedHeader.weekdayBn}, {selectedHeader.dateBn}
            </span>
            <span className="text-[#0e5b3a]">
              {activeDetail
                ? `${toBanglaNumber(activeDetail.points)}/${toBanglaNumber(MAX_DAILY_POINTS)} পয়েন্ট (${toBanglaNumber(activeDetail.score)}%) · ${toBanglaNumber(activeDetail.completedCount)}/৫ ওয়াক্ত`
                : "কোনো হিসাব রাখা হয়নি"}
            </span>
          </div>

          {activeDetail && (
            <>
              <div className="mt-2.5 grid grid-cols-5 gap-1 sm:gap-1.5">
                {PRAYER_METADATA.map((meta) => {
                  const status = activeDetail.statuses[meta.key];
                  const info = PRAYER_STATUS_LABELS[status];
                  return (
                    <div
                      key={meta.key}
                      className={`rounded-lg border px-1 py-1.5 text-center text-[10px] font-medium sm:rounded-xl sm:text-[11px] ${info.pillClass}`}
                    >
                      <p className="truncate font-bold">{meta.labelBn}</p>
                      <p className="mt-0.5 truncate text-[9px] sm:text-[10px]">
                        {info.labelBn}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {EXTRA_AMAL_METADATA.map((item) => {
                  const done = Boolean(activeDetail.extras?.[item.key]);
                  return (
                    <span
                      key={item.key}
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        done
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-stone-200 bg-white text-stone-500"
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
