"use client";

import { useState } from "react";
import { Languages, Type } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";
import type { SurahData } from "@/data/surahs";
import { DialogShell } from "@/components/ui";

interface SurahReaderModalProps {
  surah: SurahData;
  onClose: () => void;
}

type FontScale = "sm" | "md" | "lg";

const ARABIC_FONT_CLASSES: Record<FontScale, string> = {
  sm: "text-[18px] leading-[2.0]",
  md: "text-[22px] leading-[2.15]",
  lg: "text-[26px] leading-[2.25]",
};

export function SurahReaderModal({ surah, onClose }: SurahReaderModalProps) {
  const [showBangla, setShowBangla] = useState(true);
  const [fontScale, setFontScale] = useState<FontScale>("md");

  return (
    <DialogShell title={`সূরা ${surah.nameBn}`} onClose={onClose} className="dialog-wide">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-muted">{surah.prayerBn}-এর আমল · {toBanglaNumber(surah.totalAyahs)} আয়াত</span>
        <span dir="rtl" lang="ar" className="text-lg text-accent">{surah.arabicName}</span>
      </div>
      <p className="mb-4 text-sm text-muted">{surah.virtueBn}</p>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ebe6da] bg-[#faf8f3] px-4 py-2 sm:px-5">
          <button
            type="button"
            onClick={() => setShowBangla((prev) => !prev)}
            aria-pressed={showBangla}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
              showBangla
                ? "border-[#0e5b3a] bg-[#0e5b3a] text-white"
                : "border-[#e8e3d7] bg-white text-[#667068]"
            }`}
          >
            <Languages className="h-3.5 w-3.5" />
            {showBangla ? "অনুবাদ চালু" : "শুধু আরবি"}
          </button>

          <div className="flex items-center gap-1">
            <Type className="mr-1 h-3.5 w-3.5 text-[#667068]" />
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
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                  fontScale === opt.id
                    ? "bg-[#e7f3ec] text-[#0e5b3a]"
                    : "text-[#667068] hover:bg-stone-200/50"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Ayahs List */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
          <p
            dir="rtl"
            lang="ar"
            className="rounded-2xl border border-[#d8ebdf] bg-[#e7f3ec]/55 py-2.5 text-center text-lg font-medium text-[#0e5b3a]"
          >
            بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
          </p>

          {surah.ayahs.map((ayah) => (
            <div
              key={ayah.number}
              className="rounded-2xl border border-[#ebe6da] bg-white p-3.5 sm:p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex h-6 min-w-[26px] shrink-0 items-center justify-center rounded-full bg-[#e7f3ec] px-1.5 text-[11px] font-bold text-[#0e5b3a]">
                  {toBanglaNumber(ayah.number)}
                </span>
                <p
                  dir="rtl"
                  lang="ar"
                  className={`flex-1 text-right text-[#1a241d] ${ARABIC_FONT_CLASSES[fontScale]}`}
                >
                  {ayah.arabic}
                </p>
              </div>
              {showBangla && (
                <p className="mt-2.5 border-t border-[#ebe6da]/70 pt-2 text-xs leading-relaxed text-[#667068] sm:text-[13px]">
                  {ayah.bangla}
                </p>
              )}
            </div>
          ))}
        </div>
    </DialogShell>
  );
}
