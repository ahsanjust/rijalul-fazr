"use client";

import { Lock } from "lucide-react";
import { MAX_DAILY_POINTS, type PrayerName, type PrayerStatus } from "@/types/amal";
import type { DayTimeline } from "@/lib/prayerPhase";
import type { WaqtLogState } from "@/lib/todayPoints";
import { bn } from "@/lib/i18n/todayBn";
import { DayArc } from "@/components/today/DayArc";

export interface SealedSummaryCardProps {
  dateLabelBn: string;
  timeline: DayTimeline;
  logStates: Record<PrayerName, WaqtLogState>;
  statuses: Partial<Record<PrayerName, PrayerStatus>>;
  points: number;
  completedCount: number;
  onSelectWaqt?: (prayer: PrayerName) => void;
}

export function SealedSummaryCard({
  dateLabelBn,
  timeline,
  logStates,
  statuses,
  points,
  completedCount,
  onSelectWaqt,
}: SealedSummaryCardProps) {
  const pct = Math.min(100, Math.max(0, (points / MAX_DAILY_POINTS) * 100));

  return (
    <section
      aria-label={`${dateLabelBn} · ${bn.sealed.bannerTitle}`}
      className="rf-card px-4 pt-5 pb-4"
    >
      <span className="rf-card-horizon" aria-hidden="true" />

      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-[16px] font-semibold text-[var(--ink)]">
          {dateLabelBn}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--gold)_14%,transparent)] px-3 py-1 text-[13px] font-semibold text-[var(--gold)]">
          <Lock className="size-3.5" aria-hidden="true" />
          সীলকৃত
        </span>
      </div>

      <DayArc
        timeline={timeline}
        nowFraction={null}
        currentPrayer={null}
        celestial="moon"
        logStates={logStates}
        statuses={statuses}
        completedCount={completedCount}
        onSelectWaqt={onSelectWaqt}
      />

      <div className="mt-4">
        <div
          className="rf-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={MAX_DAILY_POINTS}
          aria-valuenow={points}
          aria-label={bn.sealed.summaryPoints(points, MAX_DAILY_POINTS)}
        >
          <span style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0">
          <span className="rf-display rf-num text-[20px] leading-7 font-semibold text-[var(--ink)]">
            {bn.sealed.summaryPoints(points, MAX_DAILY_POINTS)}
          </span>
          <span className="text-[14px] leading-[22px] text-[var(--ink-muted)]">
            {bn.now.waqtsDone(completedCount)}
          </span>
        </p>
      </div>
    </section>
  );
}
