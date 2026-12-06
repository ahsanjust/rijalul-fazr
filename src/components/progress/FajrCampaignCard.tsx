"use client";

import { memo, useEffect, useState } from "react";
import { ArrowRight, Check, Copy, Flame, Trophy } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";

function fallbackCopy(text: string): boolean {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(area);
    return copied;
  } catch {
    return false;
  }
}

interface FajrCampaignCardProps {
  currentFajrStreak: number;
  bestFajrStreak: number;
  fajrGoalDays: number;
  fajrCompletedInWindow: number;
  myRank?: number | null;
  totalParticipants?: number;
  onOpenLeaderboard?: () => void;
}

export const FajrCampaignCard = memo(function FajrCampaignCard({
  currentFajrStreak,
  bestFajrStreak,
  fajrGoalDays,
  fajrCompletedInWindow,
  myRank = null,
  totalParticipants = 0,
  onOpenLeaderboard,
}: FajrCampaignCardProps) {
  const goal = fajrGoalDays > 0 ? fajrGoalDays : 30;
  const streak = Math.max(0, currentFajrStreak);
  const percent = Math.min(100, Math.round((streak / goal) * 100));
  const remaining = Math.max(0, goal - streak);

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);

  async function handleCopySummary() {
    const summary = `আলহামদুলিল্লাহ! রিজালুল-ফজর (JUST IKSS)-এ আমার ফজর ধারাবাহিকতা: টানা ${toBanglaNumber(streak)} দিন (লক্ষ্য: ${toBanglaNumber(goal)} দিন)`;

    let copiedOk = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summary);
        copiedOk = true;
      }
    } catch {
      copiedOk = false;
    }

    if (!copiedOk) fallbackCopy(summary);

    setCopied(true);
  }

  return (
    <section className="surface rounded-2xl bg-gradient-to-br from-emerald-500/8 via-transparent to-amber-500/5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow mb-1">
            <span className="eyebrow-rule" aria-hidden="true" />
            <span>রিজালুল-ফজর · JUST IKSS</span>
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-semibold tracking-tight text-text sm:text-2xl">
              ফজরের ধারাবাহিকতা
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-[12px] font-semibold tabular-nums text-accent">
              <Flame className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
              টানা {toBanglaNumber(streak)} দিন
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            লক্ষ্য: টানা {toBanglaNumber(goal)} দিন ফজর ·{" "}
            {remaining > 0
              ? `আর ${toBanglaNumber(remaining)} দিন বাকি`
              : "লক্ষ্য পূরণ হয়েছে ✓"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {myRank && totalParticipants > 0 && onOpenLeaderboard && (
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="action-pill border-accent-line bg-accent-soft text-accent"
            >
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                র‍্যাংক #{toBanglaNumber(myRank)}/{toBanglaNumber(totalParticipants)}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="action-pill"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copied ? "কপি হয়েছে ✓" : "শেয়ার টেক্সট"}</span>
          </button>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-border bg-surface-2 px-3 py-2.5">
          <dt className="text-[11px] font-medium text-text-3 sm:text-[12px]">
            বর্তমান ধারা
          </dt>
          <dd className="mt-0.5 text-base font-semibold tabular-nums text-accent sm:text-lg">
            {toBanglaNumber(streak)}/{toBanglaNumber(goal)} দিন
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-surface-2 px-3 py-2.5">
          <dt className="text-[11px] font-medium text-text-3 sm:text-[12px]">
            সর্বোচ্চ ধারা
          </dt>
          <dd className="mt-0.5 text-base font-semibold tabular-nums text-text sm:text-lg">
            {toBanglaNumber(Math.max(0, bestFajrStreak))} দিন
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-surface-2 px-3 py-2.5">
          <dt className="text-[11px] font-medium text-text-3 sm:text-[12px]">
            শেষ {toBanglaNumber(goal)} দিনে
          </dt>
          <dd className="mt-0.5 text-base font-semibold tabular-nums text-text sm:text-lg">
            {toBanglaNumber(Math.max(0, fajrCompletedInWindow))} দিন
          </dd>
        </div>
      </dl>

      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-[12px] text-muted tabular-nums">
          <span>ক্যাম্পেইন অগ্রগতি</span>
          <span className="font-semibold text-accent">{toBanglaNumber(percent)}%</span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={goal}
          aria-valuenow={Math.min(streak, goal)}
          aria-label="ফজর ক্যাম্পেইন অগ্রগতি"
        >
          <div className="progress-fill" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <blockquote className="mt-4 border-t border-border/70 pt-3 text-[13px] leading-relaxed text-muted">
        &ldquo;আল্লাহর কাছে সবচেয়ে প্রিয় আমল সেটি, যা নিয়মিত করা হয় — যদিও তা
        অল্প হয়&rdquo;{" "}
        <span className="whitespace-nowrap font-semibold text-accent">
          (সহীহ বুখারি ও মুসলিম)
        </span>
      </blockquote>
    </section>
  );
});
