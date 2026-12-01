"use client";

import { memo, useCallback, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, ListPlus, Plus } from "lucide-react";
import {
  CustomAmalCheckMap,
  CustomAmalItem,
  readCustomAmalChecks,
  readCustomAmals,
  subscribeCustomAmals,
  toggleCustomAmalCheck,
} from "@/lib/customAmals";
import { toBanglaNumber } from "@/lib/scoring";

interface CustomAmalCardProps {
  userId: string;
  dateStr: string;
}

const EMPTY_LIST: CustomAmalItem[] = [];
const EMPTY_CHECKS: CustomAmalCheckMap = {};

export const CustomAmalCard = memo(function CustomAmalCard({
  userId,
  dateStr,
}: CustomAmalCardProps) {
  const getItemsSnapshot = useCallback(() => readCustomAmals(userId), [userId]);
  const getChecksSnapshot = useCallback(
    () => readCustomAmalChecks(userId, dateStr),
    [userId, dateStr]
  );

  const items = useSyncExternalStore(
    subscribeCustomAmals,
    getItemsSnapshot,
    () => EMPTY_LIST
  );
  const checks = useSyncExternalStore(
    subscribeCustomAmals,
    getChecksSnapshot,
    () => EMPTY_CHECKS
  );

  const doneCount = items.filter((item) => Boolean(checks[item.id])).length;

  return (
    <div className="mb-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a]">
            <ListPlus className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#1a241d]">আমার আমল</h2>
            <p className="text-xs text-[#667068]">
              ব্যক্তিগত নফল লক্ষ্য (ক্যাম্পেইন ৪৫ পয়েন্টের বাইরে)
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {items.length > 0 && (
            <span className="rounded-full bg-[#e7f3ec] px-2.5 py-1 text-[11px] font-bold text-[#0e5b3a]">
              {toBanglaNumber(doneCount)}/{toBanglaNumber(items.length)}
            </span>
          )}
          <Link
            href="/dashboard/me#custom-amals"
            className="inline-flex items-center gap-1 rounded-full border border-[#d8ebdf] bg-[#faf8f3] px-2.5 py-1 text-[11px] font-semibold text-[#0e5b3a] transition-colors hover:bg-[#e7f3ec]"
          >
            <Plus className="h-3.5 w-3.5" />
            যোগ করুন
          </Link>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-[#e8e3d7] bg-[#faf8f3] px-3.5 py-3 text-xs text-[#667068]">
          আপনার নিজের পছন্দের আমল (যেমন: দরূদ শরীফ, ইস্তিগফার, সদকা) যোগ করতে{" "}
          <Link
            href="/dashboard/me#custom-amals"
            className="font-semibold text-[#0e5b3a] underline"
          >
            আমি → আমার যোগ করা আমল
          </Link>{" "}
          দেখুন।
        </p>
      ) : (
        <div className="mt-3.5 space-y-2">
          {items.map((item) => {
            const checked = Boolean(checks[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleCustomAmalCheck(userId, dateStr, item.id)}
                aria-pressed={checked}
                className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors active:scale-[0.99] ${
                  checked
                    ? "border-[#bfe0cc] bg-[#f4faf6]"
                    : "border-[#ebe6da] bg-white hover:border-[#0e5b3a]/35"
                }`}
              >
                <span className="min-w-0 truncate text-sm font-semibold text-[#1a241d]">
                  {item.titleBn}
                </span>
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                    checked
                      ? "border-[#0e5b3a] bg-[#0e5b3a] text-white"
                      : "border-[#d8d2c5] bg-white text-transparent"
                  }`}
                >
                  <Check className="h-4 w-4" strokeWidth={3} />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});
