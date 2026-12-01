"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";
import type { FazrAmalItem } from "@/data/fazrAmal";
import { DialogShell } from "@/components/ui";

interface AmalReaderModalProps {
  titleBn: string;
  items: FazrAmalItem[];
  onClose: () => void;
}

export function AmalReaderModal({
  titleBn,
  items,
  onClose,
}: AmalReaderModalProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const currentItem = items[activeIndex] ?? items[0];

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") {
        setActiveIndex((index) => Math.min(items.length - 1, index + 1));
      }
      if (event.key === "ArrowLeft") {
        setActiveIndex((index) => Math.max(0, index - 1));
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [items.length]);

  if (!currentItem) return null;

  return (
    <DialogShell title={titleBn} onClose={onClose}>
      <div className="border-b border-border pb-4">
        <h3 className="text-lg font-semibold">{currentItem.titleBn}</h3>
        <p className="mt-1 text-sm text-muted">{currentItem.summaryBn}</p>
      </div>
      <div className="flex flex-wrap gap-2 border-b border-border py-3">
          {items.map((amal, index) => (
            <button
              key={amal.id}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-pressed={activeIndex === index}
              className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                activeIndex === index
                  ? "border-[#0e5b3a] bg-[#0e5b3a] text-white"
                  : "border-[#e8e3d7] bg-[#faf8f3] text-[#667068]"
              }`}
            >
              {toBanglaNumber(index + 1)}. {amal.shortBn}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          <p
            dir="rtl"
            lang="ar"
            className="whitespace-pre-line rounded-2xl border border-[#d8ebdf] bg-[#faf8f3] p-4 text-right text-[19px] leading-[2.1] text-[#1a241d] sm:text-[21px]"
          >
            {currentItem.arabic}
          </p>

          {currentItem.repeatBn && (
            <span className="mt-2 inline-block rounded-full bg-[#e7f3ec] px-2.5 py-1 text-[11px] font-semibold text-[#0e5b3a]">
              {currentItem.repeatBn}
            </span>
          )}

          <div className="mt-3 space-y-2.5">
            <div>
              <p className="text-[11px] font-bold text-[#0e5b3a]">উচ্চারণ</p>
              <p className="mt-0.5 whitespace-pre-line text-xs leading-relaxed text-[#1a241d]">
                {currentItem.pronunciationBn}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold text-[#0e5b3a]">অর্থ</p>
              <p className="mt-0.5 whitespace-pre-line text-xs leading-relaxed text-[#667068]">
                {currentItem.translationBn}
              </p>
            </div>
            <p className="text-[11px] font-medium text-[#667068]">
              সূত্র: {currentItem.sourceBn}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#ebe6da] p-3 sm:p-4">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => setActiveIndex((index) => Math.max(0, index - 1))}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#e8e3d7] px-3 text-xs font-semibold text-[#667068] transition-colors disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            আগের
          </button>
          <span className="text-[11px] font-semibold text-[#667068]">
            {toBanglaNumber(activeIndex + 1)} / {toBanglaNumber(items.length)}
          </span>
          <button
            type="button"
            disabled={activeIndex === items.length - 1}
            onClick={() =>
              setActiveIndex((index) => Math.min(items.length - 1, index + 1))
            }
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#e8e3d7] px-3 text-xs font-semibold text-[#667068] transition-colors disabled:opacity-40"
          >
            পরের
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
    </DialogShell>
  );
}
