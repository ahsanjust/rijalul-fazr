"use client";

import { AlertTriangle, Check, CheckCheck, MapPin, PencilLine, Users } from "lucide-react";
import { MAX_DAILY_POINTS } from "@/types/amal";
import type { Gender, PrayerName, PrayerStatus } from "@/types/amal";
import {
  formatMinutesToBangla,
  type ActiveForbiddenTimeInfo,
} from "@/lib/prayerTimes";
import {
  PHASE_META,
  formatCountdown,
  type DayTimeline,
  type PhaseState,
} from "@/lib/prayerPhase";
import {
  getQuickLogPoints,
  hasJamatChip,
  type WaqtLogState,
} from "@/lib/todayPoints";
import { bn } from "@/lib/i18n/todayBn";
import { DayArc } from "@/components/today/DayArc";

const cx = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(" ");

function vibrate(ms: number) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(ms);
  } catch {
    /* haptics are best-effort (Android only) */
  }
}

/* ───────────────────────────── NowHero (on the sky) ────────────────────── */

export interface NowHeroProps {
  phase: PhaseState;
  /** From bn.greeting(phase.phase, firstName). */
  greetingBn: string;
  forbidden?: ActiveForbiddenTimeInfo | null;
  locationNameBn?: string;
  onOpenRegionPicker?: () => void;
  className?: string;
}

/**
 * The largest element above the fold: waqt name (32/40) and live countdown
 * (28/32), rendered directly on the sky. Text colours come from --sky-text,
 * which is verified at 4.5:1 for every phase in both themes.
 */
export function NowHero({
  phase,
  greetingBn,
  forbidden,
  locationNameBn,
  onOpenRegionPicker,
  className,
}: NowHeroProps) {
  const meta = PHASE_META[phase.phase];
  const isDuha = phase.phase === "duha";
  const prefix = isDuha ? bn.countdown.duhaPrefix(bn.waqt.dhuhr) : undefined;
  const countdown = formatCountdown(phase.secondsRemaining, prefix);
  const nextTimeBn = formatMinutesToBangla(Math.floor(phase.nextPrayerStartSec / 60));
  const resolvedLocation = locationNameBn || bn.now.location;
  const activeForbidden =
    forbidden?.isForbidden && forbidden.current ? forbidden.current : null;
  const forbiddenCountdown = activeForbidden
    ? formatCountdown(forbidden?.secondsRemaining ?? 0).fullBn
    : null;

  return (
    <div className={cx("rf-sky-text text-center lg:text-left", className)}>
      <p className="rf-sky-muted text-[13px] leading-5 opacity-85">{greetingBn}</p>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 lg:justify-start">
        {meta.showNowChip ? (
          <span className="rf-now-chip">
            <span className="rf-now-dot" aria-hidden="true" />
            {bn.now.chip}
          </span>
        ) : null}
        <h2 className="rf-display m-0 text-[28px] leading-[34px] font-semibold sm:text-[32px] sm:leading-[40px]">
          {bn.phaseTitle[phase.phase]}
        </h2>
      </div>

      {/* role="timer" is aria-live off, so the per-second tick is not announced. */}
      <p
        role="timer"
        className="mt-1 flex flex-wrap items-baseline justify-center gap-x-2 lg:justify-start"
      >
        {prefix ? <span className="rf-sky-muted text-[15px] leading-6 opacity-85">{prefix}</span> : null}
        <span className="rf-display rf-num text-[26px] leading-8 font-semibold sm:text-[28px]">
          {countdown.durationBn}
        </span>
        <span className="rf-sky-muted text-[15px] leading-6 opacity-85">{countdown.suffixBn}</span>
      </p>

      <div className="rf-sky-muted mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[13px] leading-5 opacity-85 lg:justify-start">
        {!isDuha ? (
          <>
            <span>{bn.now.nextCaption(bn.waqt[phase.nextPrayer], nextTimeBn)}</span>
            <span aria-hidden="true">·</span>
          </>
        ) : null}
        {onOpenRegionPicker ? (
          <button
            type="button"
            onClick={onOpenRegionPicker}
            className="rf-sky-btn inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium underline decoration-current/45 underline-offset-2"
            aria-label={`অঞ্চল পরিবর্তন করুন (বর্তমান: ${resolvedLocation})`}
          >
            <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{resolvedLocation}</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{resolvedLocation}</span>
          </span>
        )}
      </div>

      {activeForbidden && forbiddenCountdown ? (
        <p
          role="status"
          className="rf-sky-pill rf-num mt-2.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {bn.forbidden.heroAlert(
              activeForbidden.labelBn,
              activeForbidden.rangeBn,
              forbiddenCountdown
            )}
          </span>
        </p>
      ) : null}
    </div>
  );
}

/* ───────────────────────────── NowCard (the horizon card) ───────────────── */

export interface NowCardProps {
  phase: PhaseState;
  timeline: DayTimeline;
  logStates: Record<PrayerName, WaqtLogState>;
  statuses?: Partial<Record<PrayerName, PrayerStatus>>;
  /** Today's total from calculateDailyPoints (0..45). */
  points: number;
  /** From countCompletedWaqts(log) (0..5). */
  completedCount: number;
  gender: Gender;
  /** One-tap log: on-time fard + sunnah (+ jamat when the member has that chip). Parent owns save + undo toast. */
  onQuickLog: (prayer: PrayerName) => void;
  /** Scroll the waqt row into view (centered) and focus its first chip. */
  onJumpToWaqt: (prayer: PrayerName) => void;
  className?: string;
}

export function NowCard({
  phase,
  timeline,
  logStates,
  statuses,
  points,
  completedCount,
  gender,
  onQuickLog,
  onJumpToWaqt,
  className,
}: NowCardProps) {
  const prayer = phase.prayer;
  const state: WaqtLogState | null = prayer ? logStates[prayer] : null;
  const withJamat = hasJamatChip(gender);
  const pct = Math.min(100, Math.max(0, (points / MAX_DAILY_POINTS) * 100));

  return (
    <section
      aria-label={bn.phaseTitle[phase.phase]}
      className={cx("rf-card px-4 pt-5 pb-4", className)}
    >
      <span className="rf-card-horizon" aria-hidden="true" />

      <DayArc
        timeline={timeline}
        nowFraction={phase.dayFraction}
        currentPrayer={prayer}
        celestial={phase.celestial}
        logStates={logStates}
        statuses={statuses}
        completedCount={completedCount}
        onSelectWaqt={onJumpToWaqt}
      />

      {/* Points as progress, never as a deficit. Only this region is aria-live. */}
      <div className="mt-4">
        <div
          className="rf-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={MAX_DAILY_POINTS}
          aria-valuenow={points}
          aria-label={bn.now.pointsToday(points)}
        >
          <span style={{ width: `${pct}%` }} />
        </div>
        <p
          aria-live="polite"
          className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0"
        >
          <span className="rf-display rf-num text-[20px] leading-7 font-semibold text-[var(--ink)]">
            {bn.now.pointsToday(points)}
          </span>
          <span className="text-[14px] leading-[22px] text-[var(--ink-muted)]">
            {bn.now.waqtsDone(completedCount)}
          </span>
        </p>
      </div>

      {prayer && state === "none" ? (
        <div className="mt-4 flex flex-col gap-1">
          <button
            type="button"
            className="rf-btn rf-btn-primary w-full"
            onClick={() => {
              vibrate(20);
              onQuickLog(prayer);
            }}
          >
            {withJamat ? (
              <Users aria-hidden="true" className="size-5" />
            ) : (
              <CheckCheck aria-hidden="true" className="size-5" />
            )}
            <span>{withJamat ? bn.now.quickLog.withJamat : bn.now.quickLog.onTime}</span>
            <span className="rf-btn-gain rf-num">
              {bn.now.gain(getQuickLogPoints(prayer, gender))}
            </span>
          </button>
          <button
            type="button"
            className="rf-btn rf-btn-text w-full"
            onClick={() => onJumpToWaqt(prayer)}
          >
            {bn.now.logSeparately}
          </button>
        </div>
      ) : null}

      {prayer && state === "partial" ? (
        <div className="mt-4">
          <button
            type="button"
            className="rf-btn rf-btn-tonal w-full"
            onClick={() => onJumpToWaqt(prayer)}
          >
            <PencilLine aria-hidden="true" className="size-5" />
            {bn.now.finishRest}
          </button>
        </div>
      ) : null}

      {prayer && state === "full" ? (
        <div
          role="status"
          className="mt-4 flex items-center gap-3 rounded-2xl bg-[var(--brand-tint)] px-4 py-3"
        >
          {/* key restarts the stamp animation when the state flips to full */}
          <span
            key={`${prayer}-full`}
            className="rf-stamp grid size-9 shrink-0 place-items-center rounded-full bg-[var(--brand)] text-[var(--on-brand)]"
          >
            <Check aria-hidden="true" className="size-5" strokeWidth={3} />
          </span>
          <p className="m-0 text-[16px] leading-[26px] font-semibold text-[var(--ink)]">
            {bn.now.fullyLogged(bn.waqt[prayer])}
          </p>
        </div>
      ) : null}
    </section>
  );
}
