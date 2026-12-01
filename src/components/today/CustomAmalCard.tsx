"use client";

import { FormEvent, memo, useCallback, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, ListPlus, Plus, Settings2, X } from "lucide-react";
import {
  addCustomAmal,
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
  readOnly?: boolean;
}

const EMPTY_LIST: CustomAmalItem[] = [];
const EMPTY_CHECKS: CustomAmalCheckMap = {};
const MAX_CUSTOM_AMALS = 15;

export const CustomAmalCard = memo(function CustomAmalCard({
  userId,
  dateStr,
  readOnly = false,
}: CustomAmalCardProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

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
  const reachedLimit = items.length >= MAX_CUSTOM_AMALS;

  function handleAddSubmit(event: FormEvent) {
    event.preventDefault();
    const cleaned = draftTitle.trim();
    if (!cleaned) {
      setFormError("আমলের নাম লিখুন।");
      return;
    }
    if (reachedLimit) {
      setFormError(`সর্বোচ্চ ${toBanglaNumber(MAX_CUSTOM_AMALS)}টি আমল যোগ করা যায়।`);
      return;
    }
    const ok = addCustomAmal(userId, cleaned);
    if (!ok) {
      setFormError("এই আমলটি ইতোমধ্যে তালিকায় আছে।");
      return;
    }
    setDraftTitle("");
    setFormError(null);
    setComposerOpen(false);
  }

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

        <div className="flex shrink-0 items-center gap-1.5">
          {items.length > 0 && (
            <span className="rounded-full bg-[#e7f3ec] px-2.5 py-1 text-[11px] font-bold text-[#0e5b3a]">
              {toBanglaNumber(doneCount)}/{toBanglaNumber(items.length)}
            </span>
          )}
          {!reachedLimit && (
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setComposerOpen((prev) => !prev);
              }}
              aria-expanded={composerOpen}
              aria-controls="custom-amal-composer"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#d8ebdf] bg-[#faf8f3] px-3 py-1 text-[11px] font-semibold text-[#0e5b3a] transition-colors hover:bg-[#e7f3ec]"
            >
              {composerOpen ? (
                <>
                  <X className="h-3.5 w-3.5" />
                  বন্ধ
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  যোগ করুন
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {composerOpen && (
        <form
          id="custom-amal-composer"
          onSubmit={handleAddSubmit}
          className="mt-3 rounded-2xl border border-[#bfe0cc] bg-[#f4faf6] p-3"
        >
          <div className="flex gap-2">
            <label htmlFor="custom-amal-new" className="sr-only">নতুন আমলের নাম</label>
            <input
              id="custom-amal-new"
              type="text"
              value={draftTitle}
              onChange={(e) => {
                setDraftTitle(e.target.value);
                if (formError) setFormError(null);
              }}
              maxLength={60}
              placeholder="যেমন: ১০০ বার দরূদ শরীফ, ইস্তিগফার"
              className="min-w-0 flex-1 rounded-xl border border-[#e8e3d7] bg-white px-3 py-2 text-xs text-[#1a241d] transition-colors focus:border-[#0e5b3a]"
              autoFocus
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-[#0e5b3a] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0b492e] active:scale-95"
            >
              যোগ
            </button>
          </div>
          {formError && (
            <p role="alert" className="mt-1.5 text-[11px] font-medium text-red-700">
              {formError}
            </p>
          )}
        </form>
      )}

      {items.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-[#e8e3d7] bg-[#faf8f3] px-3.5 py-3 text-xs text-[#667068]">
          উপরে{" "}
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="font-semibold text-[#0e5b3a] underline"
          >
            + যোগ করুন
          </button>{" "}
          চেপে সরাসরি আপনার পছন্দের আমল (যেমন: দরূদ শরীফ, ইস্তিগফার, সদকা) যোগ
          করুন অথবা{" "}
          <Link
            href="/dashboard/me#custom-amals"
            className="font-semibold text-[#0e5b3a] underline"
          >
            আমি ট্যাবে
          </Link>{" "}
          পরিচালনা করুন।
        </p>
      ) : (
        <div className="mt-3.5 space-y-2">
          {items.map((item) => {
            const checked = Boolean(checks[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                disabled={readOnly}
                onClick={() => {
                  if (readOnly) return;
                  toggleCustomAmalCheck(userId, dateStr, item.id);
                }}
                aria-pressed={checked}
                className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
                  readOnly ? "cursor-not-allowed opacity-80" : "active:scale-[0.99]"
                } ${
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

          <div className="flex justify-end pt-1">
            <Link
              href="/dashboard/me#custom-amals"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#667068] hover:text-[#0e5b3a]"
            >
              <Settings2 className="h-3 w-3" />
              তালিকা পরিচালনা
            </Link>
          </div>
        </div>
      )}
    </div>
  );
});
