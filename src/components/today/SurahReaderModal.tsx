"use client";

import { useState } from "react";
import { Languages, Type } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";
import { formatQuranArabic } from "@/data/fazrAmal";
import { SURAH_COLLECTION, type SurahData, type SurahKey } from "@/data/surahs";
import { DialogShell } from "@/components/ui";

interface SurahReaderModalProps {
  surah?: SurahData;
  surahKey?: SurahKey;
  onClose: () => void;
}

type FontScale = "sm" | "md" | "lg";

const ARABIC_FONT_CLASSES: Record<FontScale, string> = {
  sm: "text-[18px] leading-[2.0]",
  md: "text-[22px] leading-[2.15]",
  lg: "text-[26px] leading-[2.25]",
};

export function SurahReaderModal({ surah, surahKey, onClose }: SurahReaderModalProps) {
  const [showBangla, setShowBangla] = useState(true);
  const [fontScale, setFontScale] = useState<FontScale>("md");
  const resolvedSurah = surah ?? (surahKey ? SURAH_COLLECTION[surahKey] : null);
  if (!resolvedSurah) return null;

  const modalTitle = resolvedSurah.nameBn.startsWith("সূরা")
    ? resolvedSurah.nameBn
    : `সূরা ${resolvedSurah.nameBn}`;

  return (
    <DialogShell title={modalTitle} onClose={onClose} className="dialog-wide">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-muted">{resolvedSurah.prayerBn}-এর আমল · {toBanglaNumber(resolvedSurah.totalAyahs)} আয়াত</span>
        <span dir="rtl" lang="ar" className="text-lg text-accent">{resolvedSurah.arabicName}</span>
      </div>
      <p className="mb-4 text-sm text-muted">{resolvedSurah.virtueBn}</p>

      {/* Sticky Toolbar */}
      <div className="sticky -top-5 z-10 -mx-5 flex flex-wrap items-center justify-between gap-2 border-y border-border bg-surface px-5 py-2.5">
        <button
          type="button"
          onClick={() => setShowBangla((prev) => !prev)}
          aria-pressed={showBangla}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-semibold transition-colors ${
            showBangla
              ? "border-accent bg-accent text-accent-ink"
              : "border-border bg-surface-2 text-muted hover:text-text"
          }`}
        >
          <Languages className="h-3.5 w-3.5" aria-hidden="true" />
          {showBangla ? "অনুবাদ চালু" : "শুধু আরবি"}
        </button>

        <div className="flex items-center gap-1">
          <Type className="mr-1 h-3.5 w-3.5 text-muted" aria-hidden="true" />
          {(
            [
              { id: "sm", label: "ছোট" },
              { id: "md", label: "মাঝারি" },
              { id: "lg", label: "বড়" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFontScale(opt.id)}
              aria-pressed={fontScale === opt.id}
              className={`min-h-9 rounded-full px-3 py-0.5 text-[13px] font-semibold transition-colors ${
                fontScale === opt.id
                  ? "bg-accent-soft text-accent"
                  : "text-muted hover:bg-surface-muted hover:text-text"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ayahs List (single scroller via DialogShell .dialog-content) */}
      <div className="mt-4 space-y-3">
          <p
            dir="rtl"
            lang="ar"
            className="rounded-xl border border-accent-line bg-accent-soft py-3 text-center text-lg font-medium text-accent"
          >
            {formatQuranArabic("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ")}
          </p>

          {resolvedSurah.ayahs.map((ayah) => (
            <div
              key={ayah.number}
              className="rounded-xl border border-border bg-surface-2 p-4"
            >
              <div className="flex items-start justify-between gap-2.5">
                <span className="inline-flex h-7 min-w-[28px] shrink-0 items-center justify-center rounded-full bg-accent-soft px-2 text-[12px] font-bold tabular-nums text-accent">
                  {toBanglaNumber(ayah.number)}
                </span>
                <p
                  dir="rtl"
                  lang="ar"
                  className={`flex-1 text-right text-text ${ARABIC_FONT_CLASSES[fontScale]}`}
                >
                  {formatQuranArabic(ayah.arabic)}
                </p>
              </div>
              {showBangla && (
                <p className="mt-3 border-t border-border pt-2.5 text-sm leading-relaxed text-muted">
                  {ayah.bangla}
                </p>
              )}
            </div>
          ))}
        </div>
    </DialogShell>
  );
}
