"use client";

import { memo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Landmark,
  Moon,
  PencilLine,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react";
import {
  getJamatField,
  getStatusField,
  getSunnahField,
  isPrayerDone,
  toBanglaNumber,
} from "@/lib/scoring";
import {
  DailyPrayerLog,
  Gender,
  PRAYER_METADATA,
  PRAYER_STATUS_LABELS,
  PrayerName,
  PrayerStatus,
} from "@/types/amal";

const PRAYER_ICONS: Record<PrayerName, typeof Sunrise> = {
  fajr: Sunrise,
  dhuhr: Sun,
  asr: CloudSun,
  maghrib: Sunset,
  isha: Moon,
};

interface PrayerCardListProps {
  log: DailyPrayerLog;
  gender: Gender;
  savingState: "idle" | "saving" | "saved" | "error";
  onChangeLog: (updated: DailyPrayerLog) => void;
}

export const PrayerCardList = memo(function PrayerCardList({
  log,
  gender,
  savingState,
  onChangeLog,
}: PrayerCardListProps) {
  const [expandedPrayer, setExpandedPrayer] = useState<PrayerName | null>(
    "fajr"
  );
  const [isNoteOpen, setIsNoteOpen] = useState(() => Boolean(log.note));
  const note = log.note ?? "";

  const completedCount = PRAYER_METADATA.filter((meta) =>
    isPrayerDone(log[getStatusField(meta.key)])
  ).length;

  const statusChoices: PrayerStatus[] =
    gender === "female"
      ? ["ontime", "late", "qaza", "excused", "pending"]
      : ["ontime", "late", "qaza", "pending"];

  function updatePrayerStatus(prayer: PrayerName, status: PrayerStatus) {
    const statusField = getStatusField(prayer);
    const sunnahField = getSunnahField(prayer);
    const jamatField = getJamatField(prayer);

    const next: DailyPrayerLog = {
      ...log,
      [statusField]: status,
      ...(status === "pending" || status === "excused"
        ? { [jamatField]: false }
        : {}),
      ...(status === "pending" ? { [sunnahField]: false } : {}),
    };
    onChangeLog(next);
  }

  function toggleQuickDone(prayer: PrayerName) {
    const statusField = getStatusField(prayer);
    const current = log[statusField];
    updatePrayerStatus(prayer, isPrayerDone(current) ? "pending" : "ontime");
  }

  function toggleBooleanField(
    field: ReturnType<typeof getSunnahField> | ReturnType<typeof getJamatField>
  ) {
    const prayer = field.split("_")[0] as PrayerName;
    const statusField = getStatusField(prayer);
    const currentStatus = log[statusField];
    const nextValue = !log[field];

    const next: DailyPrayerLog = {
      ...log,
      [field]: nextValue,
      // Auto-mark prayer ontime if user checks sunnah/jamat from pending
      ...(nextValue && currentStatus === "pending"
        ? { [statusField]: "ontime" as PrayerStatus }
        : {}),
    };
    onChangeLog(next);
  }

  return (
    <div className="space-y-3 px-3 pt-4 pb-8 sm:space-y-4 sm:px-4">
      {/* Main Section Header Card matching Muslim Bangla style */}
      <div className="mb-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a]">
              <Landmark className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1a241d]">নামাজ</h2>
              <p className="text-xs text-[#667068]">পাঁচ ওয়াক্ত ফরজ নামাজ</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {savingState === "saving" && (
              <span className="text-[11px] font-medium text-[#667068]">
                সেভ হচ্ছে...
              </span>
            )}
            {savingState === "saved" && (
              <span className="text-[11px] font-semibold text-[#0e5b3a]">
                সংরক্ষিত ✓
              </span>
            )}
            {savingState === "error" && (
              <span className="text-[11px] font-semibold text-red-600">
                সেভ ব্যর্থ
              </span>
            )}
            <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#0e5b3a]/25 bg-[#faf8f3] text-xs font-bold text-[#0e5b3a] sm:h-10 sm:w-10">
              {toBanglaNumber(completedCount)}/৫
            </span>
          </div>
        </div>

        {/* 5 Waqt Cards Stack */}
        <div className="mt-4 space-y-3">
          {PRAYER_METADATA.map((meta) => {
            const Icon = PRAYER_ICONS[meta.key];
            const status = log[getStatusField(meta.key)];
            const sunnah = log[getSunnahField(meta.key)];
            const jamat = log[getJamatField(meta.key)];
            const done = isPrayerDone(status);
            const isExpanded = expandedPrayer === meta.key;
            const statusMeta = PRAYER_STATUS_LABELS[status];
            const subDoneCount = (sunnah ? 1 : 0) + (jamat ? 1 : 0);

            return (
              <div
                key={meta.key}
                className={`rounded-2xl border transition-colors ${
                  done
                    ? "border-[#bfe0cc] bg-[#f4faf6]"
                    : "border-[#ebe6da] bg-white"
                }`}
              >
                {/* Top Prayer Row */}
                <div className="flex items-center justify-between gap-2 p-3 sm:gap-3 sm:p-3.5">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedPrayer(isExpanded ? null : meta.key)
                    }
                    className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 text-left sm:gap-3"
                  >
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        done
                          ? "bg-[#0e5b3a] text-white"
                          : "bg-[#e7f3ec] text-[#0e5b3a]"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-base font-bold text-[#1a241d]">
                          {meta.labelBn}
                        </span>
                        {meta.isCampaignFocus && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            <Sparkles className="h-2.5 w-2.5" />
                            ক্যাম্পেইন
                          </span>
                        )}
                        {done && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.pillClass}`}
                          >
                            {statusMeta.labelBn}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#667068]">
                        {meta.fardRakatBn} · {meta.timeHintBn}
                        {subDoneCount > 0
                          ? ` · আমল ${toBanglaNumber(subDoneCount)}/২`
                          : ""}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`${meta.labelBn} চিহ্নিত করুন`}
                      onClick={() => toggleQuickDone(meta.key)}
                      className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors active:scale-95 ${
                        done
                          ? "border-[#0e5b3a] bg-[#0e5b3a] text-white shadow-sm"
                          : "border-[#d8d2c5] bg-white text-transparent hover:border-[#0e5b3a]/50"
                      }`}
                    >
                      <Check className="h-4 w-4" strokeWidth={3} />
                    </button>

                    <button
                      type="button"
                      aria-label="বিস্তারিত দেখুন"
                      onClick={() =>
                        setExpandedPrayer(isExpanded ? null : meta.key)
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-full text-[#667068] hover:bg-stone-100"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Expanded Sub-tree matching reference 504.jpg / 513.jpg */}
                {isExpanded && (
                  <div className="border-t border-[#e8e3d7]/70 px-4 pt-3 pb-4">
                    {/* Status Chips */}
                    <div className="mb-3.5 flex flex-wrap gap-1.5">
                      {statusChoices.map((choice) => {
                        const info = PRAYER_STATUS_LABELS[choice];
                        const active = status === choice;
                        return (
                          <button
                            key={choice}
                            type="button"
                            onClick={() => updatePrayerStatus(meta.key, choice)}
                            className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-semibold transition-colors active:scale-95 ${
                              active
                                ? "border-[#0e5b3a] bg-[#0e5b3a] text-white shadow-sm"
                                : "border-[#e8e3d7] bg-white text-[#667068] hover:border-[#0e5b3a]/40"
                            }`}
                          >
                            {info.labelBn}
                          </button>
                        );
                      })}
                    </div>

                    {/* Dashed Vertical Tree for Sunnah & Jamat */}
                    <div className="ml-4 space-y-3 border-l-2 border-dashed border-[#b6d9c3] pl-4">
                      <button
                        type="button"
                        onClick={() => toggleBooleanField(getSunnahField(meta.key))}
                        className="flex w-full items-center gap-3 text-left"
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                            sunnah
                              ? "border-[#0e5b3a] bg-[#0e5b3a] text-white"
                              : "border-[#d8d2c5] bg-white text-transparent"
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-[#1a241d]">
                            সুন্নত
                          </p>
                          <p className="text-xs text-[#667068]">
                            {meta.sunnahHintBn}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleBooleanField(getJamatField(meta.key))}
                        className="flex w-full items-center gap-3 text-left"
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                            jamat
                              ? "border-[#0e5b3a] bg-[#0e5b3a] text-white"
                              : "border-[#d8d2c5] bg-white text-transparent"
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-[#1a241d]">
                            জামাতের সাথে আদায়
                          </p>
                          <p className="text-xs text-[#667068]">
                            {gender === "female"
                              ? "সময়মতো বা পরিবারের সাথে জামাতে"
                              : "মসজিদে তাকবীরে উলার সাথে জামাতে"}
                          </p>
                        </div>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Daily reflection note */}
      <div className="mb-card p-4">
        <button
          type="button"
          onClick={() => setIsNoteOpen((prev) => !prev)}
          aria-expanded={isNoteOpen}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a]">
              <PencilLine className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-[#1a241d]">
                আজকের সংক্ষিপ্ত নোট (ঐচ্ছিক)
              </span>
              <span className="mt-0.5 block truncate text-[11px] text-[#667068]">
                {note.trim()
                  ? "নোটটি সংরক্ষিত আছে — দেখতে ট্যাপ করুন"
                  : "অনুভূতি বা শিক্ষা লিখে রাখুন"}
              </span>
            </span>
          </span>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#667068]">
            {isNoteOpen ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </button>

        {isNoteOpen && (
          <div className="mt-3">
            <textarea
              value={note}
              maxLength={500}
              rows={3}
              onChange={(event) =>
                onChangeLog({ ...log, note: event.target.value })
              }
              placeholder="আজকের নামাজ বা আমল নিয়ে কোনো অনুভূতি বা শিক্ষা..."
              className="w-full resize-none rounded-xl border border-[#e8e3d7] bg-[#faf8f3] p-3 text-sm text-[#1a241d] outline-none transition-colors placeholder:text-[#667068]/70 focus:border-[#0e5b3a] focus:bg-white"
            />
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#667068]">
              <span>স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে</span>
              <span>{toBanglaNumber(note.length)}/৫০০</span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Dua Footer matching reference image 505.jpg */}
      <footer className="pt-2 text-center">
        <p className="text-lg font-semibold text-[#667068]" dir="rtl">
          اللَّهُمَّ تَقَبَّلْ مِنَّا
        </p>
        <p className="mt-1 text-xs text-[#667068]">
          হে আল্লাহ, আমাদের নামাজগুলো কবুল করুন
        </p>
      </footer>
    </div>
  );
});
