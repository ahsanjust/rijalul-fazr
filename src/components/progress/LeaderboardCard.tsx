"use client";

import { memo, useState } from "react";
import { Award, Flame, Medal, Trophy, Users } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";
import type { LeaderboardResponse } from "@/lib/leaderboard";

interface LeaderboardCardProps {
  leaderboard: LeaderboardResponse | null;
}

type GenderTab = "all" | "male" | "female";

export const LeaderboardCard = memo(function LeaderboardCard({
  leaderboard,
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
    <section className="mb-card p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#c59b27]">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#1a241d]">
              রিজালুল-ফজর লিডারবোর্ড
            </h2>
            <p className="text-xs text-[#667068]">
              মোট মাসিক পয়েন্টের ভিত্তিতে ক্যাম্পেইন অবস্থান (সদস্য:{" "}
              {toBanglaNumber(leaderboard.totalParticipants)} জন)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto">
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
              className={`min-h-[44px] rounded-lg border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                genderTab === tab.id
                  ? "border-[#0e5b3a] bg-[#0e5b3a] text-white"
                  : "border-[#e8e3d7] bg-[#faf8f3] text-[#667068] hover:border-[#0e5b3a]/40"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Signed-in User Summary Banner */}
      {leaderboard.myEntry && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#d8ebdf] bg-[#e7f3ec] px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1a241d]">
            <Award className="h-4 w-4 text-[#0e5b3a]" />
            <span>
              আপনার অবস্থান:{" "}
              <strong className="text-[#0e5b3a]">
                #{toBanglaNumber(leaderboard.myEntry.rank)}
              </strong>{" "}
              / {toBanglaNumber(leaderboard.totalParticipants)} জন
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#1a241d]">
            <span>
              মোট:{" "}
              <strong className="text-[#0e5b3a]">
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
        <div className="mt-4 rounded-2xl border border-dashed border-[#e8e3d7] bg-[#faf8f3] p-6 text-center text-xs text-[#667068]">
          এই বিভাগে এখনো কোনো হিসাব পাওয়া যায়নি।
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          {visibleEntries.map((entry) => {
            const rankBadgeClass =
              entry.rank === 1
                ? "bg-amber-100 text-amber-800 border-amber-300"
                : entry.rank === 2
                  ? "bg-stone-200 text-stone-800 border-stone-300"
                  : entry.rank === 3
                    ? "bg-orange-100 text-orange-800 border-orange-300"
                    : "bg-[#faf8f3] text-[#667068] border-[#e8e3d7]";

            return (
              <div
                key={`${entry.rank}-${entry.displayName}`}
                className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${
                  entry.isSelf
                    ? "border-[#0e5b3a]/45 bg-[#f4faf6]"
                    : "border-[#ebe6da] bg-white"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${rankBadgeClass}`}
                  >
                    {entry.rank <= 3 ? (
                      <Medal className="h-4 w-4" />
                    ) : (
                      toBanglaNumber(entry.rank)
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-[#1a241d]">
                        {entry.displayName}
                      </span>
                      {entry.isSelf && (
                        <span className="rounded-full bg-[#0e5b3a] px-2 py-0.5 text-[10px] font-bold text-white">
                          আপনি
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2.5 text-[11px] text-[#667068]">
                      <span>
                        গড় {toBanglaNumber(entry.monthAveragePoints)}/৪৫ (
                        {toBanglaNumber(entry.monthAverageScore)}%)
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        <Flame className="h-3 w-3 text-orange-500" />
                        ফজর {toBanglaNumber(entry.currentFajrStreak)} দিন
                      </span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="text-sm font-bold text-[#0e5b3a]">
                    {toBanglaNumber(entry.monthTotalPoints)} পয়েন্ট
                  </p>
                  <p className="text-[10px] text-[#667068]">
                    {toBanglaNumber(entry.monthLoggedDays)} দিন
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#667068]">
        <Users className="h-3.5 w-3.5 shrink-0" />
        বোনদের ব্যক্তিগত প্রাইভেসি রক্ষায় অন্যদের কাছে বোনদের নাম গোপন রাখা হয়েছে।
      </p>
    </section>
  );
});
