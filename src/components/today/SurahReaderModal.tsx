"use client";

import { useState } from "react";
import { Languages, Type } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";
import { formatQuranArabic } from "@/data/fazrAmal";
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
  const modalTitle = surah.nameBn.startsWith("সূরা")
    ? surah.nameBn
    : `সূরা ${surah.nameBn}`;

  return (
    <DialogShell title={modalTitle} onClose={onClose} className="dialog-wide">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-muted">{surah.prayerBn}-এর আমল · {toBanglaNumber(surah.totalAyahs)} আয়াত</span>
        <span dir="rtl" lang="ar" className="text-lg text-accent">{surah.arabicName}</span>
      </div>
      <p className="mb-4 text-sm text-muted">{surah.virtueBn}</p>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-2 px-3.5 py-2">
          <button
            type="button"
            onClick={() => setShowBangla((prev) => !prev)}
            aria-pressed={showBangla}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-semibold transition-colors ${
              showBangla
                ? "border-accent bg-accent text-accent-ink"
                : "border-border bg-surface text-muted hover:text-text"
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

        {/* Ayahs List */}
        <div className="mt-4 min-h-0 flex-1 space-y-3 overflow-y-auto">
          <p
            dir="rtl"
            lang="ar"
            className="rounded-xl border border-accent-line bg-accent-soft py-3 text-center text-lg font-medium text-accent"
          >
            {formatQuranArabic("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ")}
          </p>

          {surah.ayahs.map((ayah) => (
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
