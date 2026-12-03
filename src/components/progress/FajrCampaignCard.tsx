"use client";

import { memo, useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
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
}

export const FajrCampaignCard = memo(function FajrCampaignCard({
  currentFajrStreak,
  bestFajrStreak,
  fajrGoalDays,
  fajrCompletedInWindow,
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
    const summary = `আলহামদুলিল্লাহ! রিজালুল-ফজর (JUST IKSS)-এ আমার টানা ফজর স্ট্রিক: ${toBanglaNumber(streak)} দিন (লক্ষ্য: ${toBanglaNumber(goal)} দিন)`;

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
    <section className="border-t border-border pt-7">
      <div className="grid items-center gap-2 md:grid-cols-[minmax(0,1fr)_auto] md:gap-8">
        <div className="min-w-0">
          <p className="eyebrow">
            <span className="eyebrow-rule" aria-hidden="true" />
            <span>রিজালুল-ফজর · JUST IKSS</span>
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            ফজরের ধারাবাহিকতা
          </h2>
          <p className="mt-1 text-sm text-muted">
            লক্ষ্য: টানা {toBanglaNumber(goal)} দিন ফজর আদায় ·{" "}
            {remaining > 0
              ? `আর ${toBanglaNumber(remaining)} দিন বাকি`
              : "লক্ষ্য পূরণ হয়েছে ✓"}
          </p>

          <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
            <div>
              <dt className="text-[12px] uppercase tracking-wider text-text-3">
                বর্তমান স্ট্রিক
              </dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums text-accent">
                {toBanglaNumber(streak)} / {toBanglaNumber(goal)} দিন
              </dd>
            </div>
            <div>
              <dt className="text-[12px] uppercase tracking-wider text-text-3">
                সর্বোচ্চ স্ট্রিক
              </dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums text-text">
                {toBanglaNumber(Math.max(0, bestFajrStreak))} দিন
              </dd>
            </div>
            <div>
              <dt className="text-[12px] uppercase tracking-wider text-text-3">
                শেষ {toBanglaNumber(goal)} দিনে
              </dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums text-text">
                {toBanglaNumber(Math.max(0, fajrCompletedInWindow))} দিন ফজর
              </dd>
            </div>
          </dl>

          <div
            className="progress-track mt-5 max-w-lg"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={goal}
            aria-valuenow={Math.min(streak, goal)}
            aria-label="ফজর ক্যাম্পেইন অগ্রগতি"
          >
            <div className="progress-fill" style={{ width: `${percent}%` }} />
          </div>
        </div>

        <div className="mt-5 md:mt-0 md:self-end">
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
            {copied ? "কপি হয়েছে ✓" : "অগ্রগতি কপি করুন"}
          </button>
        </div>
      </div>

      <blockquote className="milestone-callout mt-5">
        <p className="text-sm leading-relaxed text-text">
          &ldquo;আল্লাহর কাছে সবচেয়ে প্রিয় আমল সেটি, যা নিয়মিত করা হয় —
          যদিও তা অল্প হয়&rdquo;{" "}
          <span className="whitespace-nowrap font-semibold text-accent">
            (সহীহ বুখারি ও মুসলিম)
          </span>
        </p>
      </blockquote>
    </section>
  );
});
