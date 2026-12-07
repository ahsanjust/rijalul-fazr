"use client";

import { ArrowRight, RefreshCw, Trophy, Users } from "lucide-react";
import { bn, fmt } from "@/lib/i18n/progressBn";
import type { LeaderboardResponse } from "@/lib/leaderboard";

export interface CommunitySectionProps {
  leaderboard: LeaderboardResponse | null;
  loading: boolean;
  error: boolean;
  isOffline: boolean;
  onRetry: () => void;
  /** When set, shows top 3 + own rank as a compact preview card with a button to open the full tab. */
  previewLimit?: number;
  onOpenFull?: () => void;
}

export function CommunitySection({
  leaderboard,
  loading,
  error,
  isOffline,
  onRetry,
  previewLimit,
  onOpenFull,
}: CommunitySectionProps) {
  const allEntries = leaderboard?.topEntries ?? [];
  const entries = previewLimit ? allEntries.slice(0, previewLimit) : allEntries;
  const myEntry = leaderboard?.myEntry ?? null;
  const selfInShown = Boolean(myEntry && entries.some((e) => e.isSelf));

  return (
    <section aria-label={bn.community.title} className="pg-card p-5">
      <div className="mb-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="rf-display m-0 flex items-center gap-2 text-[20px] leading-7 font-semibold text-[var(--ink)]">
            {previewLimit ? (
              <Trophy className="size-5 text-[var(--brand)]" aria-hidden="true" />
            ) : (
              <Users className="size-5 text-[var(--brand)]" aria-hidden="true" />
            )}
            {bn.community.title}
          </h2>
          {isOffline ? (
            <span className="rounded-full bg-[var(--surface-quiet)] px-3 py-1 text-[13px] font-medium text-[var(--ink-muted)]">
              {bn.states.offline}
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-[14px] leading-[22px] text-[var(--ink-muted)]">
          {bn.community.header}
        </p>
      </div>

      {loading && !leaderboard ? (
        <div className="space-y-2.5">
          <div className="h-14 animate-pulse rounded-2xl bg-[var(--surface-quiet)]" />
          <div className="h-14 animate-pulse rounded-2xl bg-[var(--surface-quiet)]" />
          <div className="h-14 animate-pulse rounded-2xl bg-[var(--surface-quiet)]" />
        </div>
      ) : error && !leaderboard ? (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-quiet)] p-5 text-center">
          <p className="m-0 text-[15px] font-semibold text-[var(--ink)]">
            {bn.states.loadFailed}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="rf-btn rf-btn-tonal rf-btn-compact mt-3"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            {bn.states.retry}
          </button>
        </div>
      ) : entries.length === 0 ? (
        <p className="py-6 text-center text-[15px] text-[var(--ink-muted)]">
          {bn.community.empty}
        </p>
      ) : (
        <>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {entries.map((entry) => {
              const isTop3 = entry.rank <= 3;
              return (
                <li
                  key={`${entry.rank}-${entry.displayName}`}
                  className={`flex min-h-14 items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${
                    entry.isSelf
                      ? "border-[var(--brand)] bg-[var(--brand-tint)]"
                      : "border-[var(--line)] bg-[var(--surface-quiet)]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-full text-[14px] font-bold pg-num ${
                        isTop3
                          ? "bg-[color-mix(in_srgb,var(--gold-300)_42%,var(--surface))] text-[var(--ink)] ring-1 ring-[var(--gold-500)]"
                          : "bg-[var(--surface)] text-[var(--ink-muted)] ring-1 ring-[var(--line)]"
                      }`}
                    >
                      {fmt.num(entry.rank)}
                    </span>
                    <div className="min-w-0">
                      <span className="block truncate text-[16px] font-semibold text-[var(--ink)]">
                        {entry.isSelf ? bn.community.ownRow : entry.displayName}
                      </span>
                      <span className="block text-[13px] text-[var(--ink-muted)]">
                        ফজর টানা {fmt.num(entry.currentFajrStreak)} দিন ·{" "}
                        {fmt.num(entry.monthLoggedDays)} দিন হিসাব
                      </span>
                    </div>
                  </div>

                  <span className="rf-display shrink-0 text-[18px] font-bold text-[var(--ink)] pg-num">
                    {fmt.num(entry.monthTotalPoints)}
                  </span>
                </li>
              );
            })}
          </ul>

          {myEntry && !selfInShown ? (
            <div className="mt-3 flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-[var(--brand)] bg-[var(--brand-tint)] px-3.5 py-2.5">
              <div>
                <span className="block text-[15px] font-semibold text-[var(--ink)]">
                  {bn.community.ownPosition(myEntry.rank)}
                </span>
                <span className="block text-[13px] text-[var(--ink-muted)]">
                  {fmt.num(myEntry.monthLoggedDays)} দিন হিসাব
                </span>
              </div>
              <span className="rf-display text-[18px] font-bold text-[var(--ink)] pg-num">
                {fmt.num(myEntry.monthTotalPoints)}
              </span>
            </div>
          ) : null}

          {previewLimit && onOpenFull ? (
            <button
              type="button"
              onClick={onOpenFull}
              className="rf-btn rf-btn-tonal mt-3 w-full"
            >
              <span>{bn.community.viewFull}</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}
