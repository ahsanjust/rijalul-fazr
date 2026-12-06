"use client";

import { memo, useState } from "react";
import { Calendar, HelpCircle, RotateCcw } from "lucide-react";
import {
  formatBanglaDateHeader,
  formatBanglaHijriDate,
  getSevenDayStrip,
  toBanglaNumber,
} from "@/lib/scoring";
import { MAX_DAILY_POINTS } from "@/types/amal";
import { ScoringGuideModal } from "@/components/ScoringGuideModal";

interface TodayHeaderProps {
  todayStr: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  completedCount: number;
  dailyPoints: number;
  dailyScore: number;
  weekCounts: Record<string, number>;
  userName?: string;
}

export const TodayHeader = memo(function TodayHeader({
  todayStr,
  selectedDate,
  onSelectDate,
  completedCount,
  dailyPoints,
  dailyScore,
  weekCounts,
  userName,
}: TodayHeaderProps) {
  const [guideOpen, setGuideOpen] = useState(false);

  if (!todayStr || !selectedDate) {
    return (
      <div
        className="h-44 animate-pulse border-b border-border pt-8"
        aria-label="আজকের তথ্য লোড হচ্ছে"
      />
    );
  }

  const dateHeader = formatBanglaDateHeader(selectedDate, todayStr);
  const hijriDate = formatBanglaHijriDate(selectedDate);
  const strip = getSevenDayStrip(todayStr);
  const firstName = userName?.trim().split(/\s+/)[0]?.slice(0, 20);
  const points = Math.max(0, Math.min(MAX_DAILY_POINTS, dailyPoints));
  const clampedScore = Math.max(0, Math.min(100, dailyScore));

  return (
    <header className="pb-3 pt-3 sm:pb-5 sm:pt-5">
      {/* Row 1: Greeting + compact action pills (never crushes the title) */}
      <div className="flex items-center justify-between gap-2">
        <p className="eyebrow mb-0 min-w-0">
          <span className="eyebrow-rule shrink-0" aria-hidden="true" />
          <span className="truncate">
            {firstName
              ? `আসসালামু আলাইকুম, ${firstName}`
              : `৫ ওয়াক্ত · ${toBanglaNumber(MAX_DAILY_POINTS)} পয়েন্ট`}
          </span>
        </p>

        <div className="flex shrink-0 items-center gap-1.5">
          {!dateHeader.isToday ? (
            <button
              type="button"
              onClick={() => onSelectDate(todayStr)}
              className="action-pill min-h-9 px-2.5 py-1 text-[12px]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>আজকে</span>
            </button>
          ) : null}
          <label className="action-pill relative min-h-9 cursor-pointer overflow-hidden px-2.5 py-1 text-[12px]">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            <span>তারিখ</span>
            <input
              type="date"
              min="2020-01-01"
              max={todayStr}
              value={selectedDate}
              onChange={(e) => {
                const nextDate = e.target.value;
                if (
                  /^\d{4}-\d{2}-\d{2}$/.test(nextDate) &&
                  nextDate >= "2020-01-01" &&
                  nextDate <= todayStr
                ) {
                  onSelectDate(nextDate);
                }
              }}
              aria-label="যেকোনো আগের তারিখ নির্বাচন করুন"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            aria-label={`${toBanglaNumber(MAX_DAILY_POINTS)} পয়েন্ট নিয়মাবলি`}
            className="action-pill min-h-9 px-2.5 py-1 text-[12px]"
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>নিয়ম</span>
          </button>
        </div>
      </div>

      {/* Row 2: Full-width title & date */}
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h1 className="text-[24px] font-semibold tracking-tight text-text sm:text-[30px]">
          {dateHeader.isToday ? "আজকের আমল" : dateHeader.weekdayBn}
        </h1>
        <p className="text-[12px] font-medium text-muted tabular-nums sm:text-[13px]">
          {dateHeader.dateBn}
          {hijriDate ? ` · ${hijriDate}` : ""}
        </p>
      </div>

      {/* Row 3: Compact 7-day strip + unified score card */}
      <div className="mt-3 grid gap-3 sm:mt-4 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-stretch lg:gap-6">
        <nav
          aria-label="দিন নির্বাচন"
          className="grid grid-cols-7 gap-1.5 self-start lg:max-w-[480px]"
        >
          {strip.map((day) => {
            const selected = day.date === selectedDate;
            const complete = (weekCounts[day.date] ?? 0) === 5;
            return (
              <button
                key={day.date}
                type="button"
                onClick={() => onSelectDate(day.date)}
                aria-pressed={selected}
                aria-label={`${day.dayShortBn}, ${day.dayNumBn}${complete ? ", সব ওয়াক্ত সম্পন্ন" : ""}`}
                className={`flex min-h-[46px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1 transition-colors sm:min-h-[52px] sm:py-1.5 ${
                  selected
                    ? "border-accent-line bg-accent-soft text-accent"
                    : complete
                      ? "border-border bg-surface text-accent hover:border-border-strong"
                      : "border-border/70 bg-surface/60 text-muted hover:border-border-strong hover:text-text"
                }`}
              >
                <span className="text-[11px] leading-tight opacity-85">
                  {day.dayShortBn}
                </span>
                <span className="text-[13px] font-semibold leading-tight tabular-nums sm:text-[15px]">
                  {day.dayNumBn}
                </span>
                <span
                  aria-hidden="true"
                  className={`h-1 w-1 rounded-full ${
                    complete
                      ? "bg-accent"
                      : selected
                        ? "bg-accent/55"
                        : "bg-transparent"
                  }`}
                />
              </button>
            );
          })}
        </nav>

        <div className="surface min-w-0 rounded-2xl p-3.5 sm:p-4">
          <dl className="flex items-baseline justify-between gap-4">
            <div>
              <dt className="text-[12px] text-text-3">অর্জিত পয়েন্ট</dt>
              <dd className="text-[16px] font-semibold leading-tight tabular-nums text-text sm:text-[17px]">
                {toBanglaNumber(points)}
                <span className="text-[12px] font-medium text-muted">
                  {" / "}
                  {toBanglaNumber(MAX_DAILY_POINTS)}
                </span>
              </dd>
            </div>
            <div className="text-right">
              <dt className="text-[12px] text-text-3">সম্পন্ন ওয়াক্ত</dt>
              <dd className="text-[16px] font-semibold leading-tight tabular-nums text-accent sm:text-[17px]">
                {toBanglaNumber(completedCount)}
                <span className="text-[12px] font-medium text-muted">
                  {" / "}৫
                </span>
              </dd>
            </div>
          </dl>

          <div
            className="progress-track mt-2.5"
            role="progressbar"
            aria-label={`আজকের অগ্রগতি ${toBanglaNumber(clampedScore)} শতাংশ`}
            aria-valuenow={clampedScore}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="progress-fill"
              style={{ width: `${clampedScore}%` }}
            />
          </div>
        </div>
      </div>

      {guideOpen ? (
        <ScoringGuideModal onClose={() => setGuideOpen(false)} />
      ) : null}
    </header>
  );
});
