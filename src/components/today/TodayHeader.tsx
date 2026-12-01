"use client";

import { memo } from "react";
import {
  formatBanglaDateHeader,
  formatBanglaHijriDate,
  getSevenDayStrip,
  toBanglaNumber,
} from "@/lib/scoring";

interface TodayHeaderProps {
  todayStr: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  completedCount: number;
  dailyScore: number;
  weekCounts: Record<string, number>;
}

export const TodayHeader = memo(function TodayHeader({
  todayStr,
  selectedDate,
  onSelectDate,
  completedCount,
  dailyScore,
  weekCounts,
}: TodayHeaderProps) {
  if (!todayStr || !selectedDate) {
    return (
      <header className="islamic-pattern-bg rounded-b-[2rem] px-4 pt-5 pb-5 text-white shadow-sm sm:px-5 sm:pt-6">
        <div className="h-36 animate-pulse rounded-2xl bg-white/10" />
      </header>
    );
  }

  const dateHeader = formatBanglaDateHeader(selectedDate, todayStr);
  const hijriDate = formatBanglaHijriDate(selectedDate);
  const strip = getSevenDayStrip(todayStr);

  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, dailyScore));
  const strokeDashoffset =
    circumference - (clampedScore / 100) * circumference;

  return (
    <header className="islamic-pattern-bg rounded-b-[2rem] px-4 pt-5 pb-4 text-white shadow-sm sm:px-5 sm:pt-6 sm:pb-5">
      <div className="flex items-start justify-between gap-3 sm:gap-4">
        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-emerald-50">
            রিজালুল-ফজর · JUST IKSS
          </span>
          <h1 className="mt-2 text-xl font-bold leading-tight sm:text-2xl">
            {dateHeader.isToday ? "আজ, " : ""}
            {dateHeader.weekdayBn}
          </h1>
          <p className="mt-0.5 text-[13px] leading-snug text-emerald-100/95 sm:text-sm">
            {dateHeader.dateBn}
          </p>
          {hijriDate ? (
            <p className="mt-0.5 text-[11px] leading-snug text-emerald-100/80">
              {hijriDate}
            </p>
          ) : null}
          <p className="mt-2 text-xs text-emerald-100/90">
            বিসমিল্লাহ — আজকের ৫ ওয়াক্ত নামাজের হিসাব
          </p>
        </div>

        {/* Circular Progress Ring matching Muslim Bangla Today screen */}
        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/10 sm:h-20 sm:w-20">
          <svg
            className="h-16 w-16 -rotate-90 sm:h-20 sm:w-20"
            viewBox="0 0 72 72"
          >
            <circle
              cx="36"
              cy="36"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="5"
            />
            <circle
              cx="36"
              cy="36"
              r={radius}
              fill="none"
              stroke="#ffffff"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset] duration-300"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-base font-bold leading-none">
              {toBanglaNumber(clampedScore)}%
            </span>
            <span className="mt-1 text-[11px] text-emerald-100">
              {toBanglaNumber(completedCount)}/৫
            </span>
          </div>
        </div>
      </div>

      {/* 7-Day Date Strip */}
      <div className="mt-4 grid grid-cols-7 gap-1 sm:mt-5 sm:gap-1.5">
        {strip.map((day) => {
          const isSelected = day.date === selectedDate;
          const countForDay = weekCounts[day.date] ?? 0;

          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelectDate(day.date)}
              className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl py-1.5 transition-colors active:scale-95 sm:rounded-2xl sm:py-2 ${
                isSelected
                  ? "bg-white text-[#0e5b3a] shadow-sm"
                  : "text-emerald-50/90 hover:bg-white/10"
              }`}
            >
              <span className="text-[10px] font-medium opacity-85 sm:text-[11px]">
                {day.dayShortBn}
              </span>
              <span
                className={`mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold sm:mt-1 sm:h-8 sm:w-8 sm:text-sm ${
                  isSelected
                    ? "bg-[#e7f3ec] text-[#0e5b3a]"
                    : countForDay === 5
                      ? "bg-emerald-400/30 text-white ring-1 ring-white/50"
                      : countForDay > 0
                        ? "bg-white/15 text-white"
                        : "bg-white/5 text-emerald-50"
                }`}
              >
                {day.dayNumBn}
              </span>
            </button>
          );
        })}
      </div>
    </header>
  );
});
