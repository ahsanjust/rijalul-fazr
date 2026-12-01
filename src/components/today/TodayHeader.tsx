"use client";

import { memo, useState } from "react";
import { HelpCircle } from "lucide-react";
import {
  formatBanglaDateHeader,
  formatBanglaHijriDate,
  getSevenDayStrip,
  toBanglaNumber,
} from "@/lib/scoring";
import { MAX_DAILY_POINTS } from "@/types/amal";
import { ScoringGuideModal } from "@/components/ScoringGuideModal";
import { LivePrayerClockBar } from "@/components/today/LivePrayerClockBar";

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
  weekCounts,
  userName,
}: TodayHeaderProps) {
  const [guideOpen, setGuideOpen] = useState(false);

  if (!todayStr || !selectedDate) {
    return <div className="h-48 animate-pulse bg-surface-muted" aria-label="আজকের তথ্য লোড হচ্ছে" />;
  }

  const dateHeader = formatBanglaDateHeader(selectedDate, todayStr);
  const hijriDate = formatBanglaHijriDate(selectedDate);
  const strip = getSevenDayStrip(todayStr);
  const firstName = userName?.trim().split(/\s+/)[0]?.slice(0, 20);
  const points = Math.max(0, Math.min(MAX_DAILY_POINTS, dailyPoints));

  return (
    <header className="px-4 sm:px-6">
      <div className="page-header pb-3">
        <div className="min-w-0">
          {firstName ? <p className="eyebrow">আসসালামু আলাইকুম, {firstName}</p> : null}
          <h1 className="page-title">{dateHeader.isToday ? "আজ" : dateHeader.weekdayBn}</h1>
          <p className="mt-1 text-base text-muted">{dateHeader.dateBn}</p>
          {hijriDate ? <p className="mt-1 text-sm text-muted">{hijriDate}</p> : null}
        </div>
        <div className="page-actions">
          <span className="text-base text-muted">
            <strong className="text-text">{toBanglaNumber(completedCount)}/৫</strong> ওয়াক্ত ·{" "}
            <strong className="text-accent">{toBanglaNumber(points)}/{toBanglaNumber(MAX_DAILY_POINTS)}</strong> পয়েন্ট
          </span>
          <button type="button" onClick={() => setGuideOpen(true)} className="button button-quiet" aria-label="পয়েন্টের নিয়মাবলি">
            <HelpCircle className="h-5 w-5" aria-hidden="true" />
            <span className="hidden sm:inline">নিয়মাবলি</span>
          </button>
        </div>
      </div>

      <nav aria-label="দিন নির্বাচন" className="grid grid-cols-7 gap-1 border-y border-border py-2">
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
              className={`flex min-h-[56px] flex-col items-center justify-center rounded-lg border px-1 text-sm ${
                selected ? "border-accent bg-accent-soft text-accent" : "border-transparent text-muted hover:bg-surface-muted"
              }`}
            >
              <span>{day.dayShortBn}</span>
              <span className={`mt-0.5 font-semibold ${complete ? "underline decoration-accent decoration-2 underline-offset-4" : ""}`}>
                {day.dayNumBn}
              </span>
            </button>
          );
        })}
      </nav>
      {!dateHeader.isToday ? (
        <button type="button" onClick={() => onSelectDate(todayStr)} className="button button-quiet mt-2 px-0">
          আজকের হিসাবে ফিরুন
        </button>
      ) : null}
      <LivePrayerClockBar />
      {guideOpen ? <ScoringGuideModal onClose={() => setGuideOpen(false)} /> : null}
    </header>
  );
});
