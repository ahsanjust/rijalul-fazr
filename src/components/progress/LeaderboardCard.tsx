"use client";

import { memo, useState } from "react";
import { Award, Flame, Trophy, Users, WifiOff } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";
import type { LeaderboardResponse } from "@/lib/leaderboard";

interface LeaderboardCardProps {
  leaderboard: LeaderboardResponse | null;
  isOfflineCached?: boolean;
  cachedAt?: number | null;
}

function formatCachedTimeBn(timestamp?: number | null): string {
  if (!timestamp || !Number.isFinite(timestamp)) return "";
  try {
    return new Date(timestamp).toLocaleString("bn-BD", {
      timeZone: "Asia/Dhaka",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

type GenderTab = "all" | "male" | "female";

function getRankBadgeStyle(rank: number): string {
  if (rank === 1) {
    return "border-amber-400/50 bg-amber-500/15 text-amber-500";
  }
  if (rank === 2) {
    return "border-slate-400/45 bg-slate-400/15 text-text";
  }
  if (rank === 3) {
    return "border-orange-500/45 bg-orange-500/15 text-orange-400";
  }
  return "border-border bg-surface-2 text-muted";
}

export const LeaderboardCard = memo(function LeaderboardCard({
  leaderboard,
  isOfflineCached = false,
  cachedAt = null,
}: LeaderboardCardProps) {
  const [genderTab, setGenderTab] = useState<GenderTab>("all");

  if (!leaderboard || leaderboard.totalParticipants === 0) {
    return null;
  }

  const visibleEntries = leaderboard.topEntries.filter((entry) => {
    if (genderTab === "male") return entry.gender === "male";
    if (genderTab === "female") return entry.gender === "female";
    return true;
  });

  return (
    <section className="surface rounded-2xl p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow mb-1">
            <span className="eyebrow-rule" aria-hidden="true" />
            <span>সদস্য: {toBanglaNumber(leaderboard.totalParticipants)} জন</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="section-title">রিজালুল-ফজর লিডারবোর্ড</h2>
            {isOfflineCached && (
              <span className="inline-flex items-center gap-1 rounded-full border border-warning/35 bg-warning-bg px-2.5 py-0.5 text-[12px] font-semibold text-warning">
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                অফলাইন কপি
              </span>
            )}
          </div>
        </div>

        <div
          className="segmented-rail self-start sm:self-auto"
          role="group"
          aria-label="বিভাগ ফিল্টার"
        >
          {(
            [
              { id: "all", label: "সবাই" },
              { id: "male", label: "ভাই" },
              { id: "female", label: "বোন" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setGenderTab(tab.id)}
              aria-pressed={genderTab === tab.id}
              className="segmented-tab min-h-9 px-3 text-[12px]"
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Signed-in User Summary Banner */}
      {leaderboard.myEntry && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent-line bg-accent-soft px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-text">
            <Award className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>
              আপনার অবস্থান:{" "}
              <strong className="tabular-nums text-accent">
                #{toBanglaNumber(leaderboard.myEntry.rank)}
              </strong>{" "}
              / {toBanglaNumber(leaderboard.totalParticipants)} জন
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm tabular-nums text-text">
            <span>
              মোট:{" "}
              <strong className="text-accent">
                {toBanglaNumber(leaderboard.myEntry.monthTotalPoints)} পয়েন্ট
              </strong>
            </span>
            <span>
              গড়:{" "}
              <strong>
                {toBanglaNumber(leaderboard.myEntry.monthAveragePoints)}/৪৫
              </strong>
            </span>
          </div>
        </div>
      )}

      {visibleEntries.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-border bg-surface-2 p-6 text-center text-sm text-muted">
          এই বিভাগে এখনো কোনো হিসাব পাওয়া যায়নি।
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          {visibleEntries.map((entry) => (
            <div
              key={`${entry.rank}-${entry.displayName}`}
              className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition-colors ${
                entry.isSelf
                  ? "border-accent-line bg-accent-soft/55"
                  : "border-border bg-surface-2"
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center gap-0.5 rounded-full border text-[13px] font-bold tabular-nums ${getRankBadgeStyle(
                    entry.rank
                  )}`}
                >
                  {entry.rank === 1 ? (
                    <Trophy className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    toBanglaNumber(entry.rank)
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-[14px] font-semibold text-text sm:text-[15px]">
                      {entry.displayName}
                    </span>
                    {entry.isSelf && (
                      <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-ink">
                        আপনি
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] tabular-nums text-muted">
                    <span>
                      গড় {toBanglaNumber(entry.monthAveragePoints)}/৪৫ (
                      {toBanglaNumber(entry.monthAverageScore)}%)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Flame className="h-3 w-3 text-warning" aria-hidden="true" />
                      {toBanglaNumber(entry.currentFajrStreak)} দিন ফজর
                    </span>
                  </div>
                </div>
              </div>

              <div className="shrink-0 text-right tabular-nums">
                <p className="text-[14px] font-bold text-accent sm:text-[15px]">
                  {toBanglaNumber(entry.monthTotalPoints)} পয়েন্ট
                </p>
                <p className="text-[11px] text-muted">
                  {toBanglaNumber(entry.monthLoggedDays)} দিন
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="mt-4 flex items-center gap-1.5 text-[12px] text-muted sm:text-[13px]">
        <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
        গোপনীয়তা রক্ষায় লিডারবোর্ডে অন্য সবার আসল নাম দেখানো হয় না।
      </p>

      {isOfflineCached && (
        <p
          role="status"
          className="mt-3 flex items-start gap-2 rounded-xl border border-warning/35 bg-warning-bg px-3.5 py-2.5 text-[13px] leading-relaxed text-text"
        >
          <WifiOff
            className="mt-0.5 h-4 w-4 shrink-0 text-warning"
            aria-hidden="true"
          />
          <span>
            ইন্টারনেট সংযোগ না থাকায় সর্বশেষ অনলাইনে থাকা অবস্থার লিডারবোর্ড
            দেখানো হচ্ছে (এটি আপডেটেড নয়)
            {formatCachedTimeBn(cachedAt)
              ? ` · সর্বশেষ আপডেট: ${formatCachedTimeBn(cachedAt)}`
              : ""}
            ।
          </span>
        </p>
      )}
    </section>
  );
});
