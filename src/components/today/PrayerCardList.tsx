"use client";

import { memo, useState } from "react";
import {
  BookHeart,
  BookOpen,
  Check,
  ChevronDown,
  CloudSun,
  Lock,
  Moon,
  PencilLine,
  ScrollText,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react";
import {
  calculateExtraAmalsPoints,
  calculateSalahPoints,
  calculateWaqtPoints,
  getJamatField,
  getStatusField,
  getSunnahField,
  getWaqtMaxPoints,
  hasAnyNaflDone,
  isPrayerDone,
  toBanglaNumber,
} from "@/lib/scoring";
import {
  DailyPrayerLog,
  EXTRA_AMAL_METADATA,
  EXTRA_AMALS_MAX_POINTS,
  ExtraAmalKey,
  Gender,
  NAFL_SUBITEMS,
  NaflDetailKey,
  PRAYER_METADATA,
  PRAYER_STATUS_LABELS,
  PrayerName,
  PrayerStatus,
} from "@/types/amal";
import { ADHKAR_SETS, type AdhkarSetKey } from "@/data/adhkarSets";
import { SURAH_COLLECTION, type SurahKey } from "@/data/surahs";
import { AmalReaderModal } from "@/components/today/AmalReaderModal";
import { SurahReaderModal } from "@/components/today/SurahReaderModal";
import { CustomAmalCard } from "@/components/today/CustomAmalCard";

type SectionFilter = "all" | "salah" | "extras" | "azkar";

interface ReaderPromptRowProps {
  labelBn: string;
  onRead: () => void;
}

function ReaderPromptRow({ labelBn, onRead }: ReaderPromptRowProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d8ebdf] bg-[#e7f3ec] px-3 py-2">
      <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[#1a241d]">
        <BookOpen className="h-4 w-4 shrink-0 text-[#0e5b3a]" />
        <span className="truncate">{labelBn}</span>
      </span>
      <button
        type="button"
        onClick={onRead}
        className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full bg-[#0e5b3a] px-3.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#0b492e] active:scale-95"
      >
        পড়ুন
      </button>
    </div>
  );
}

const EXTRA_AMAL_ICONS: Record<ExtraAmalKey, typeof BookOpen> = {
  quran_recitation: BookOpen,
  hadith_reading: ScrollText,
  nafl_prayer: Sparkles,
};

const PRAYER_ICONS: Record<PrayerName, typeof Sunrise> = {
  fajr: Sunrise,
  dhuhr: Sun,
  asr: CloudSun,
  maghrib: Sunset,
  isha: Moon,
};

function getMissingWaqtHints(
  status: PrayerStatus,
  sunnah: boolean,
  jamat: boolean,
  gender: Gender
): string[] {
  if (status === "pending" || status === "excused") return [];
  const hints: string[] = [];
  if (!sunnah) hints.push("সুন্নত বাকি");
  if (status === "ontime" && gender !== "female" && !jamat) {
    hints.push("জামাত বাকি");
  }
  return hints;
}

interface PrayerCardListProps {
  userId: string;
  log: DailyPrayerLog;
  gender: Gender;
  readOnly?: boolean;
  savingState: "idle" | "saving" | "saved" | "error";
  onChangeLog: (
    updater: DailyPrayerLog | ((prev: DailyPrayerLog) => DailyPrayerLog)
  ) => void;
  onRetrySave?: () => void;
}

export const PrayerCardList = memo(function PrayerCardList({
  userId,
  log,
  gender,
  readOnly = false,
  savingState,
  onChangeLog,
  onRetrySave,
}: PrayerCardListProps) {
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>("all");
  const [expandedPrayer, setExpandedPrayer] = useState<PrayerName | null>(
    "fajr"
  );
  const [naflExpanded, setNaflExpanded] = useState(false);
  const [isNoteOpen, setIsNoteOpen] = useState(() => Boolean(log.note));
  const [activeAdhkarSet, setActiveAdhkarSet] = useState<AdhkarSetKey | null>(
    null
  );
  const [activeSurah, setActiveSurah] = useState<SurahKey | null>(null);
  const note = log.note ?? "";

  const completedCount = PRAYER_METADATA.filter((meta) =>
    isPrayerDone(log[getStatusField(meta.key)])
  ).length;
  const salahPoints = calculateSalahPoints(log, gender);
  const extraPoints = calculateExtraAmalsPoints(log);

  function toggleExtraAmal(key: ExtraAmalKey) {
    if (readOnly) return;
    if (key === "nafl_prayer") {
      onChangeLog((prev) => {
        const nextNafl = !hasAnyNaflDone(prev);
        return {
          ...prev,
          nafl_prayer: nextNafl,
          nafl_details: nextNafl ? prev.nafl_details : {},
        };
      });
      return;
    }
    onChangeLog((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }

  function toggleNaflSubitem(subKey: NaflDetailKey) {
    if (readOnly) return;
    onChangeLog((prev) => {
      const currentDetails = prev.nafl_details ?? {};
      const nextDetails = {
        ...currentDetails,
        [subKey]: !currentDetails[subKey],
      };
      const anySub = NAFL_SUBITEMS.some((item) => Boolean(nextDetails[item.key]));
      return {
        ...prev,
        nafl_details: nextDetails,
        nafl_prayer: anySub,
      };
    });
  }

  const statusChoices: PrayerStatus[] =
    gender === "female"
      ? ["ontime", "late", "qaza", "excused", "pending"]
      : ["ontime", "late", "qaza", "pending"];

  function updatePrayerStatus(prayer: PrayerName, status: PrayerStatus) {
    if (readOnly) return;
    const statusField = getStatusField(prayer);
    const sunnahField = getSunnahField(prayer);
    const jamatField = getJamatField(prayer);

    onChangeLog((prev) => ({
      ...prev,
      [statusField]: status,
      ...(status === "pending" || status === "excused"
        ? { [jamatField]: false }
        : {}),
      ...(status === "pending" ? { [sunnahField]: false } : {}),
    }));
  }

  function toggleQuickDone(prayer: PrayerName) {
    if (readOnly) return;
    const statusField = getStatusField(prayer);
    const sunnahField = getSunnahField(prayer);
    const jamatField = getJamatField(prayer);

    onChangeLog((prev) => {
      const nextStatus: PrayerStatus = isPrayerDone(prev[statusField])
        ? "pending"
        : "ontime";
      return {
        ...prev,
        [statusField]: nextStatus,
        ...(nextStatus === "pending"
          ? { [jamatField]: false, [sunnahField]: false }
          : {}),
      };
    });
  }

  function toggleBooleanField(
    field: ReturnType<typeof getSunnahField> | ReturnType<typeof getJamatField>
  ) {
    if (readOnly) return;
    const prayer = field.split("_")[0] as PrayerName;
    const statusField = getStatusField(prayer);

    onChangeLog((prev) => {
      const currentStatus = prev[statusField];
      const nextValue = !prev[field];
      return {
        ...prev,
        [field]: nextValue,
        // Auto-mark prayer ontime if user checks sunnah/jamat from pending
        ...(nextValue && currentStatus === "pending"
          ? { [statusField]: "ontime" as PrayerStatus }
          : {}),
      };
    });
  }

  const showSalah = sectionFilter === "all" || sectionFilter === "salah";
  const showExtras = sectionFilter === "all" || sectionFilter === "extras";
  const showAzkar = sectionFilter === "all" || sectionFilter === "azkar";

  return (
    <div className="space-y-3 px-3 pt-4 pb-8 sm:space-y-4 sm:px-4">
      {readOnly && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/95 px-3.5 py-2.5 text-xs text-amber-900 shadow-xs"
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p className="leading-relaxed">
            <span className="font-bold">পূর্ববর্তী দিনের হিসাব (শুধুমাত্র দেখার জন্য):</span>{" "}
            প্রতিটি দিন ফজরের ওয়াক্ত থেকে শুরু হয় এবং পরদিন ফজরের পর আগের দিনের আমল আর পরিবর্তন করা যায় না।
          </p>
        </div>
      )}

      {/* Muslim Bangla style quick filter chips */}
      <div className="flex flex-wrap gap-2" aria-label="আমলের বিভাগ">
        {(
          [
            { id: "all", label: "সব আমল" },
            { id: "salah", label: "নামাজ (৪০)" },
            { id: "extras", label: "অন্যান্য ও নফল (৫)" },
            { id: "azkar", label: "সকাল-সন্ধ্যা জিকির" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSectionFilter(tab.id)}
            aria-pressed={sectionFilter === tab.id}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              sectionFilter === tab.id
                ? "border-[#0e5b3a] bg-[#0e5b3a] text-white shadow-sm"
                : "border-[#ebe6da] bg-white text-[#667068] hover:border-[#0e5b3a]/40"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Responsive Workspace: 2 columns on Desktop when viewing all, 1 column on Mobile/Filtered */}
      <div
        className={
          sectionFilter === "all"
            ? "space-y-3 sm:space-y-4 lg:grid lg:grid-cols-12 lg:items-start lg:gap-4 lg:space-y-0"
            : "space-y-3 sm:space-y-4 lg:mx-auto lg:max-w-2xl"
        }
      >
        {/* Main Section Header Card matching Muslim Bangla style */}
        {showSalah && (
          <div
            className={`mb-card p-4 sm:p-5 ${
              sectionFilter === "all" ? "lg:col-span-7" : ""
            }`}
          >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="section-title">নামাজ</h2>
            <p className="text-sm text-muted">পাঁচ ওয়াক্ত ফরজ নামাজ</p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:gap-2.5">
            <span className="sr-only" role="status" aria-live="polite">
              {savingState === "saving" ? "আমল সংরক্ষণ হচ্ছে" : savingState === "saved" ? "আমল সংরক্ষিত হয়েছে" : savingState === "error" ? "আমল সংরক্ষণ ব্যর্থ হয়েছে" : ""}
            </span>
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
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-red-600">
                  সেভ ব্যর্থ
                </span>
                {onRetrySave && (
                  <button
                    type="button"
                    onClick={onRetrySave}
                    className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700 hover:bg-red-100"
                  >
                    আবার সেভ
                  </button>
                )}
              </div>
            )}
            <span className="rounded-full bg-[#e7f3ec] px-2.5 py-1 text-[11px] font-bold text-[#0e5b3a]">
              {toBanglaNumber(salahPoints)}/৪০ পয়েন্ট
            </span>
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
            const waqtPoints = calculateWaqtPoints(meta.key, log, gender);
            const waqtMaxPoints = getWaqtMaxPoints(meta.key);
            const missingHints = !isExpanded
              ? getMissingWaqtHints(status, sunnah, jamat, gender)
              : [];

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
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            waqtPoints > 0
                              ? "bg-[#e7f3ec] text-[#0e5b3a]"
                              : "bg-stone-100 text-[#667068]"
                          }`}
                        >
                          {toBanglaNumber(waqtPoints)}/
                          {toBanglaNumber(waqtMaxPoints)} পয়েন্ট
                        </span>
                        {done && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.pillClass}`}
                          >
                            {statusMeta.labelBn}
                          </span>
                        )}
                        {missingHints.map((hint) => (
                          <span
                            key={hint}
                            className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800"
                          >
                            {hint}
                          </span>
                        ))}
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
                      aria-label={done ? `${meta.labelBn} পূর্ণ করা হয়েছে, আবার বাকি করুন` : `${meta.labelBn} পূর্ণ করুন`}
                      aria-pressed={done}
                      onClick={() => toggleQuickDone(meta.key)}
                      className={`flex h-11 w-11 items-center justify-center rounded-lg border-2 transition-colors ${
                        done
                          ? "border-[#0e5b3a] bg-[#0e5b3a] text-white shadow-sm"
                          : "border-[#d8d2c5] bg-white text-transparent hover:border-[#0e5b3a]/50"
                      }`}
                    >
                      <Check className="h-4 w-4" strokeWidth={3} />
                    </button>

                    <button
                      type="button"
                      aria-label={`${meta.labelBn} বিস্তারিত দেখুন`}
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedPrayer(isExpanded ? null : meta.key)
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-full text-[#667068] transition-colors hover:bg-stone-100"
                    >
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-300 ease-out ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Expanded Sub-tree matching reference 504.jpg / 513.jpg */}
                <div
                  aria-hidden={!isExpanded}
                  inert={!isExpanded || undefined}
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                    isExpanded
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                  <div className="border-t border-[#e8e3d7]/70 px-4 pt-3 pb-4">
                    {/* Status Chips */}
                    <fieldset className="mb-3.5">
                      <legend className="mb-2 text-sm font-medium text-text">{meta.labelBn} কীভাবে আদায় করেছেন?</legend>
                      <div className="flex flex-wrap gap-2">
                        {statusChoices.map((choice) => (
                          <label key={choice} className="control-option">
                            <input type="radio" name={`${meta.key}-status`} checked={status === choice} onChange={() => updatePrayerStatus(meta.key, choice)} />
                            <span>{PRAYER_STATUS_LABELS[choice].labelBn}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>

                    {/* Dashed Vertical Tree for Sunnah & Jamat */}
                    <div className="ml-4 space-y-3 border-l-2 border-dashed border-[#b6d9c3] pl-4">
                      <button
                        type="button"
                        onClick={() => toggleBooleanField(getSunnahField(meta.key))}
                        aria-pressed={sunnah}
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
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-[#1a241d]">
                              সুন্নত
                            </p>
                            <span className="rounded-full bg-[#e7f3ec] px-2 py-0.5 text-[10px] font-semibold text-[#0e5b3a]">
                              +{toBanglaNumber(meta.key === "fajr" ? 5 : 2)}{" "}
                              পয়েন্ট
                            </span>
                          </div>
                          <p className="text-xs text-[#667068]">
                            {meta.sunnahHintBn}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleBooleanField(getJamatField(meta.key))}
                        aria-pressed={jamat}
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
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-[#1a241d]">
                              জামাতের সাথে আদায়
                            </p>
                            {gender === "male" ? (
                              <span className="rounded-full bg-[#e7f3ec] px-2 py-0.5 text-[10px] font-semibold text-[#0e5b3a]">
                                +{toBanglaNumber(meta.key === "fajr" ? 5 : 1)}{" "}
                                পয়েন্ট
                              </span>
                            ) : (
                              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-[#667068]">
                                ঐচ্ছিক
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#667068]">
                            {gender === "female"
                              ? "সময়মতো আদায়েই পূর্ণ পয়েন্ট (পরিবারের সাথে জামাত ঐচ্ছিক)"
                              : "মসজিদে তাকবীরে উলার সাথে জামাতে"}
                          </p>
                        </div>
                      </button>

                      {meta.key === "fajr" && (
                        <div className="space-y-2">
                          <ReaderPromptRow
                            labelBn="ফজরের পরের বিশেষ জিকির ও দোয়া"
                            onRead={() => setActiveAdhkarSet("fajr")}
                          />
                          <ReaderPromptRow
                            labelBn="সূরা ইয়াসিন তিলাওয়াত (৮৩ আয়াত)"
                            onRead={() => setActiveSurah("yasin")}
                          />
                        </div>
                      )}

                      {meta.key === "maghrib" && (
                        <div className="space-y-2">
                          <ReaderPromptRow
                            labelBn="সূরা ওয়াকিয়া তিলাওয়াত (৯৬ আয়াত)"
                            onRead={() => setActiveSurah("waqiah")}
                          />
                          <ReaderPromptRow
                            labelBn="মাগরিবের পরের বিশেষ আমল ও হেফাজতের দুআ"
                            onRead={() => setActiveAdhkarSet("maghrib")}
                          />
                        </div>
                      )}

                      {meta.key === "isha" && (
                        <div className="space-y-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              onChangeLog((prev) => ({
                                ...prev,
                                witr_done: !prev.witr_done,
                              }))
                            }
                            aria-pressed={log.witr_done}
                            className="flex w-full items-center gap-3 text-left"
                          >
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                log.witr_done
                                  ? "border-[#0e5b3a] bg-[#0e5b3a] text-white"
                                  : "border-[#d8d2c5] bg-white text-transparent"
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" strokeWidth={3} />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-[#1a241d]">
                                বিতর (ওয়াজিব) ৩ রাকাত
                              </p>
                              <p className="text-xs text-[#667068]">
                                এশার পর বা শেষ রাতে আদায় করুন
                              </p>
                            </div>
                          </button>

                          <ReaderPromptRow
                            labelBn="সূরা মুলক তিলাওয়াত (৩০ আয়াত)"
                            onRead={() => setActiveSurah("mulk")}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}

        <div
          className={`space-y-3 sm:space-y-4 ${
            sectionFilter === "all" ? "lg:col-span-5" : ""
          }`}
        >
      {/* Extra Daily Activities Card (Quran, Hadith, Nafl = 5 pts) */}
      {showExtras && (
        <div className="mb-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a]">
                <BookHeart className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-[#1a241d]">
                  অন্যান্য আমল
                </h2>
                <p className="text-xs text-[#667068]">
                  দৈনিক তিলাওয়াত, হাদীস ও নফল (সর্বোচ্চ{" "}
                  {toBanglaNumber(EXTRA_AMALS_MAX_POINTS)} পয়েন্ট)
                </p>
              </div>
            </div>

            <span className="shrink-0 rounded-full bg-[#e7f3ec] px-2.5 py-1 text-[11px] font-bold text-[#0e5b3a]">
              {toBanglaNumber(extraPoints)}/
              {toBanglaNumber(EXTRA_AMALS_MAX_POINTS)} পয়েন্ট
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            {EXTRA_AMAL_METADATA.map((item) => {
              const Icon = EXTRA_AMAL_ICONS[item.key];
              const checked =
                item.key === "nafl_prayer"
                  ? hasAnyNaflDone(log)
                  : Boolean(log[item.key]);
              const earned = checked ? item.points : 0;
              const isNafl = item.key === "nafl_prayer";
              const naflCount = NAFL_SUBITEMS.filter(
                (s) => log.nafl_details?.[s.key]
              ).length;

              return (
                <div
                  key={item.key}
                  className={`rounded-2xl border transition-colors ${
                    checked
                      ? "border-[#bfe0cc] bg-[#f4faf6]"
                      : "border-[#ebe6da] bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5 p-3 sm:gap-3 sm:p-3.5">
                    <button
                      type="button"
                      onClick={() =>
                        isNafl
                          ? setNaflExpanded((prev) => !prev)
                          : toggleExtraAmal(item.key)
                      }
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          checked
                            ? "bg-[#0e5b3a] text-white"
                            : "bg-[#e7f3ec] text-[#0e5b3a]"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-[#1a241d] sm:text-base">
                            {item.labelBn}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              checked
                                ? "bg-[#e7f3ec] text-[#0e5b3a]"
                                : "bg-stone-100 text-[#667068]"
                            }`}
                          >
                            {toBanglaNumber(earned)}/
                            {toBanglaNumber(item.points)} পয়েন্ট
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[#667068]">
                          {isNafl && naflCount > 0
                            ? `${toBanglaNumber(naflCount)}টি নফল নামাজ আদায় হয়েছে`
                            : item.hintBn}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`${item.labelBn} চিহ্নিত করুন`}
                        onClick={() => toggleExtraAmal(item.key)}
                        aria-pressed={checked}
                        className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-colors active:scale-95 ${
                          checked
                            ? "border-[#0e5b3a] bg-[#0e5b3a] text-white shadow-sm"
                            : "border-[#d8d2c5] bg-white text-transparent hover:border-[#0e5b3a]/50"
                        }`}
                      >
                        <Check className="h-4 w-4" strokeWidth={3} />
                      </button>

                      {isNafl && (
                        <button
                          type="button"
                          aria-label="নফল নামাজের তালিকা"
                          aria-expanded={naflExpanded}
                          onClick={() => setNaflExpanded((prev) => !prev)}
                          className="flex h-9 w-9 items-center justify-center rounded-full text-[#667068] transition-colors hover:bg-stone-100"
                        >
                          <ChevronDown
                            className={`h-4 w-4 transition-transform duration-300 ease-out ${
                              naflExpanded ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                      )}
                    </div>
                  </div>

                  {isNafl && (
                    <div
                      aria-hidden={!naflExpanded}
                      inert={!naflExpanded || undefined}
                      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                        naflExpanded
                          ? "grid-rows-[1fr] opacity-100"
                          : "grid-rows-[0fr] opacity-0"
                      }`}
                    >
                      <div className="overflow-hidden">
                    <div className="border-t border-[#e8e3d7]/70 px-4 pt-3 pb-3.5">
                      <p className="mb-2.5 text-[11px] font-semibold text-[#667068]">
                        যেকোনো নফল নামাজ পড়লেই নফল পয়েন্ট (+১) যুক্ত হবে:
                      </p>
                      <div className="ml-2 space-y-2.5 border-l-2 border-dashed border-[#b6d9c3] pl-3.5">
                        {NAFL_SUBITEMS.map((sub) => {
                          const subChecked = Boolean(
                            log.nafl_details?.[sub.key]
                          );
                          return (
                            <button
                              key={sub.key}
                              type="button"
                              onClick={() => toggleNaflSubitem(sub.key)}
                              aria-pressed={subChecked}
                              className="flex w-full items-center gap-3 text-left"
                            >
                              <span
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                  subChecked
                                    ? "border-[#0e5b3a] bg-[#0e5b3a] text-white"
                                    : "border-[#d8d2c5] bg-white text-transparent"
                                }`}
                              >
                                <Check
                                  className="h-3.5 w-3.5"
                                  strokeWidth={3}
                                />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-[#1a241d] sm:text-sm">
                                  {sub.labelBn}
                                </p>
                                <p className="truncate text-[11px] text-[#667068]">
                                  {sub.hintBn}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Morning & Evening Masnun Adhkar Card */}
      {showAzkar && (
        <div className="mb-card p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[#1a241d]">
                সকাল-সন্ধ্যার আমল
              </h2>
              <p className="text-xs text-[#667068]">
                ফজর ও মাগরিবের পর মাসনূন জিকির ও হেফাজতের দুআ
              </p>
            </div>
          </div>

          <div className="mt-3.5 space-y-2">
            <ReaderPromptRow
              labelBn="সকাল-সন্ধ্যার মূল জিকিরসমূহ (৬টি আমল)"
              onRead={() => setActiveAdhkarSet("morningEvening")}
            />
            <ReaderPromptRow
              labelBn="সকালের আমল (ফজরের পর)"
              onRead={() => setActiveAdhkarSet("fajr")}
            />
            <ReaderPromptRow
              labelBn="সন্ধ্যার আমল (মাগরিবের পর)"
              onRead={() => setActiveAdhkarSet("maghrib")}
            />
          </div>
        </div>
      )}

      {/* User's Personal Custom Amals Card */}
      {showExtras && (
        <CustomAmalCard
          userId={userId}
          dateStr={log.log_date}
          readOnly={readOnly}
        />
      )}

      {/* Daily reflection note */}
      <div className="mb-card p-4">
        <button
          type="button"
          onClick={() => setIsNoteOpen((prev) => !prev)}
          aria-expanded={isNoteOpen}
          aria-controls="daily-note"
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
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-300 ease-out ${
                isNoteOpen ? "rotate-180" : ""
              }`}
            />
          </span>
        </button>

        <div
          aria-hidden={!isNoteOpen}
          inert={!isNoteOpen || undefined}
          className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
            isNoteOpen
              ? "grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="overflow-hidden">
            <div id="daily-note" className="mt-3">
              <label htmlFor="daily-reflection" className="mb-2 block text-sm font-medium text-text">আজকের নোট</label>
              <textarea
                id="daily-reflection"
                value={note}
                maxLength={500}
                rows={3}
                readOnly={readOnly}
                disabled={readOnly}
                onChange={(event) => {
                  if (readOnly) return;
                  const nextNote = event.target.value;
                  onChangeLog((prev) => ({ ...prev, note: nextNote }));
                }}
                placeholder="আজকের নামাজ বা আমল নিয়ে কোনো অনুভূতি বা শিক্ষা..."
                className="w-full resize-none rounded-xl border border-[#e8e3d7] bg-[#faf8f3] p-3 text-sm text-[#1a241d] transition-colors placeholder:text-[#667068]/70 focus:border-[#0e5b3a] focus:bg-white disabled:cursor-not-allowed disabled:opacity-75"
              />
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#667068]">
                <span>স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে</span>
                <span>{toBanglaNumber(note.length)}/৫০০</span>
              </div>
            </div>
          </div>
        </div>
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

      {activeAdhkarSet && (
        <AmalReaderModal
          titleBn={ADHKAR_SETS[activeAdhkarSet].titleBn}
          items={ADHKAR_SETS[activeAdhkarSet].items}
          onClose={() => setActiveAdhkarSet(null)}
        />
      )}

      {activeSurah && (
        <SurahReaderModal
          surah={SURAH_COLLECTION[activeSurah]}
          onClose={() => setActiveSurah(null)}
        />
      )}
      </div>
      </div>
    </div>
  );
});
