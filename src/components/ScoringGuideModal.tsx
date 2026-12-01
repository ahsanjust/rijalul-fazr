"use client";

import { useEffect } from "react";
import { BookOpen, ShieldCheck, Sparkles, Sunrise, X } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";

interface ScoringGuideModalProps {
  onClose: () => void;
}

export function ScoringGuideModal({ onClose }: ScoringGuideModalProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="scoring-guide-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="mb-card flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#ebe6da] p-4 sm:p-5">
          <div>
            <p className="text-[11px] font-semibold text-[#0e5b3a]">
              রিজালুল-ফজর · JUST IKSS
            </p>
            <h3
              id="scoring-guide-title"
              className="mt-0.5 text-lg font-bold text-[#1a241d]"
            >
              দৈনিক {toBanglaNumber(45)} পয়েন্টের হিসাব ও নিয়মাবলি
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#667068] hover:bg-stone-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
          <div className="rounded-2xl border border-[#d8ebdf] bg-[#e7f3ec] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-bold text-[#0e5b3a]">
                <Sunrise className="h-4 w-4" />
                ১. ফজর নামাজ
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#0e5b3a]">
                সর্বোচ্চ ২০ পয়েন্ট
              </span>
            </div>
            <ul className="mt-2 space-y-1 text-xs text-[#1a241d]">
              <li>• সুন্নত (২ রাকাত): +৫ পয়েন্ট</li>
              <li>• সময়মতো জামাতে ফরজ: +১৫ পয়েন্ট (একাকী +১০ পয়েন্ট)</li>
              <li>• দেরিতে +৭ পয়েন্ট · কাজা +৫ পয়েন্ট</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-[#ebe6da] bg-[#faf8f3] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-bold text-[#1a241d]">
                <Sparkles className="h-4 w-4 text-[#0e5b3a]" />
                ২. বাকি ৪ ওয়াক্ত (যোহর, আসর, মাগরিব, এশা)
              </span>
              <span className="rounded-full bg-[#e7f3ec] px-2.5 py-0.5 text-xs font-bold text-[#0e5b3a]">
                ৫ × ৪ = ২০ পয়েন্ট
              </span>
            </div>
            <ul className="mt-2 space-y-1 text-xs text-[#667068]">
              <li>• প্রতি ওয়াক্তে সুন্নত: +২ পয়েন্ট</li>
              <li>• সময়মতো জামাতে ফরজ: +৩ পয়েন্ট (একাকী +২ পয়েন্ট)</li>
              <li>• দেরিতে +২ পয়েন্ট · কাজা +১ পয়েন্ট</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-[#ebe6da] bg-[#faf8f3] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-bold text-[#1a241d]">
                <BookOpen className="h-4 w-4 text-[#0e5b3a]" />
                ৩. অন্যান্য আমল
              </span>
              <span className="rounded-full bg-[#e7f3ec] px-2.5 py-0.5 text-xs font-bold text-[#0e5b3a]">
                সর্বোচ্চ ৫ পয়েন্ট
              </span>
            </div>
            <ul className="mt-2 space-y-1 text-xs text-[#667068]">
              <li>• কুরআন তিলাওয়াত: +২ পয়েন্ট</li>
              <li>• হাদীস পাঠ: +২ পয়েন্ট</li>
              <li>• নফল নামাজ (তাহাজ্জুদ/ইশরাক/চাশত/আওয়াবীন/তাহিয়্যাতুল ওযু): +১ পয়েন্ট</li>
            </ul>
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl border border-[#ebe6da] bg-white p-3.5 text-xs text-[#667068]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0e5b3a]" />
            <p className="leading-relaxed">
              <strong className="text-[#1a241d]">বোনদের ও প্রাইভেসি নিয়ম:</strong>{" "}
              মহিলা সদস্যরা সময়মতো বা শরিয়তসম্মত ওজর অবস্থায় পূর্ণ ফরজ পয়েন্ট
              (ফজর ১৫, বাকি ৩) পান। লিডারবোর্ডে বোনদের প্রাইভেসি রক্ষায় অন্যদের
              কাছে আসল নাম গোপন রাখা হয়।
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
