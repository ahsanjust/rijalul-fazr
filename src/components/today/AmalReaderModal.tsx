"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";
import { formatQuranArabic, type FazrAmalItem } from "@/data/fazrAmal";
import { DialogShell } from "@/components/ui";

interface AmalReaderModalProps {
  titleBn: string;
  items: FazrAmalItem[];
  pdfUrl?: string;
  onClose: () => void;
}

export function AmalReaderModal({
  titleBn,
  items,
  pdfUrl,
  onClose,
}: AmalReaderModalProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const currentItem = items[activeIndex] ?? items[0];

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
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
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold">{currentItem.titleBn}</h3>
          <p className="mt-1 text-sm text-muted">{currentItem.summaryBn}</p>
        </div>
        {pdfUrl ? (
          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="action-pill shrink-0 text-accent"
          >
            পূর্ণ বই (PDF) ↗
          </a>
        ) : null}
      </div>
      <div className="sticky -top-5 z-10 -mx-5 flex flex-wrap gap-2 border-b border-border bg-surface px-5 py-3">
        {items.map((amal, index) => (
          <button
            key={amal.id}
            type="button"
            onClick={() => setActiveIndex(index)}
            aria-pressed={activeIndex === index}
            className={`min-h-9 shrink-0 rounded-full border px-3 py-1 text-[13px] font-semibold transition-colors ${
              activeIndex === index
                ? "border-accent bg-accent text-accent-ink"
                : "border-border bg-surface-2 text-muted hover:text-text"
            }`}
          >
            {toBanglaNumber(index + 1)}. {amal.shortBn}
          </button>
        ))}
      </div>

      <div
        className="py-4"
        onTouchStart={(event) => {
          const touch = event.touches[0];
          if (!touch) return;
          touchStartRef.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(event) => {
          const start = touchStartRef.current;
          touchStartRef.current = null;
          const touch = event.changedTouches[0];
          if (!start || !touch) return;
          const dx = touch.clientX - start.x;
          const dy = touch.clientY - start.y;
          if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            if (dx < 0) {
              setActiveIndex((index) => Math.min(items.length - 1, index + 1));
            } else {
              setActiveIndex((index) => Math.max(0, index - 1));
            }
          }
        }}
      >
        <p
          dir="rtl"
          lang="ar"
          className="whitespace-pre-line rounded-xl border border-accent-line bg-surface-2 p-4 text-right text-[19px] leading-[2.1] text-text sm:text-[21px]"
        >
          {formatQuranArabic(currentItem.arabic)}
        </p>

        {currentItem.repeatBn && (
          <span className="mt-3 inline-block rounded-full bg-accent-soft px-3 py-1 text-[13px] font-semibold text-accent">
            {currentItem.repeatBn}
          </span>
        )}

        <div className="mt-4 space-y-3">
          <div>
            <p className="text-[13px] font-semibold text-accent">উচ্চারণ</p>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-text">
              {currentItem.pronunciationBn}
            </p>
          </div>
          <div>
            <p className="text-[13px] font-semibold text-accent">অর্থ</p>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted">
              {currentItem.translationBn}
            </p>
          </div>
          <p className="text-[13px] font-medium text-muted">
            সূত্র: {currentItem.sourceBn}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
        <button
          type="button"
          disabled={activeIndex === 0}
          onClick={() => setActiveIndex((index) => Math.max(0, index - 1))}
          className="button button-secondary px-3 text-sm"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          আগের
        </button>
        <span className="text-[13px] font-semibold tabular-nums text-muted">
          {toBanglaNumber(activeIndex + 1)} / {toBanglaNumber(items.length)}
        </span>
        <button
          type="button"
          disabled={activeIndex === items.length - 1}
          onClick={() =>
            setActiveIndex((index) => Math.min(items.length - 1, index + 1))
          }
          className="button button-secondary px-3 text-sm"
        >
          পরের
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </DialogShell>
  );
}
