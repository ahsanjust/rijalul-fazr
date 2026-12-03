"use client";

import { BookOpen, ShieldCheck, Sparkles, Sunrise } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";
import { DialogShell } from "@/components/ui";

interface ScoringGuideModalProps {
  onClose: () => void;
}

export function ScoringGuideModal({ onClose }: ScoringGuideModalProps) {
  return (
    <DialogShell
      title={`দৈনিক ${toBanglaNumber(45)} পয়েন্টের হিসাব ও নিয়মাবলি`}
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="rounded-xl border border-accent-line bg-accent-soft p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-semibold text-accent">
              <Sunrise className="h-4 w-4 shrink-0" aria-hidden="true" />
              ১. ফজর নামাজ
            </span>
            <span className="shrink-0 whitespace-nowrap rounded-full bg-surface px-2.5 py-0.5 text-[12px] font-semibold text-accent">
              সর্বোচ্চ ২০ পয়েন্ট
            </span>
          </div>
          <ul className="mt-2 space-y-1 text-[13px] text-text">
            <li>• সুন্নত (২ রাকাত): +৫ পয়েন্ট</li>
            <li>• সময়মতো জামাতে ফরজ: +১৫ পয়েন্ট (একাকী +১০ পয়েন্ট)</li>
            <li>• দেরিতে +৭ পয়েন্ট · কাজা +৫ পয়েন্ট</li>
          </ul>
        </div>

        <div className="rounded-xl border border-border bg-surface-2 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-semibold text-text">
              <Sparkles className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              ২. বাকি ৪ ওয়াক্ত (যোহর, আসর, মাগরিব, এশা)
            </span>
            <span className="shrink-0 whitespace-nowrap rounded-full bg-accent-soft px-2.5 py-0.5 text-[12px] font-semibold text-accent">
              ৫ × ৪ = ২০ পয়েন্ট
            </span>
          </div>
          <ul className="mt-2 space-y-1 text-[13px] text-muted">
            <li>• প্রতি ওয়াক্তে সুন্নত: +২ পয়েন্ট</li>
            <li>• সময়মতো জামাতে ফরজ: +৩ পয়েন্ট (একাকী +২ পয়েন্ট)</li>
            <li>• দেরিতে +২ পয়েন্ট · কাজা +১ পয়েন্ট</li>
          </ul>
        </div>

        <div className="rounded-xl border border-border bg-surface-2 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-semibold text-text">
              <BookOpen className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              ৩. অন্যান্য আমল
            </span>
            <span className="shrink-0 whitespace-nowrap rounded-full bg-accent-soft px-2.5 py-0.5 text-[12px] font-semibold text-accent">
              সর্বোচ্চ ৫ পয়েন্ট
            </span>
          </div>
          <ul className="mt-2 space-y-1 text-[13px] text-muted">
            <li>• কুরআন তিলাওয়াত: +২ পয়েন্ট</li>
            <li>• হাদীস পাঠ: +২ পয়েন্ট</li>
            <li>• নফল নামাজ (তাহাজ্জুদ/ইশরাক/চাশত/আওয়াবীন/তাহিয়্যাতুল ওযু): +১ পয়েন্ট</li>
          </ul>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface p-4 text-[13px] text-muted">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong className="text-text">বোনদের ও প্রাইভেসি নিয়ম:</strong>{" "}
            মহিলা সদস্যরা সময়মতো বা শরিয়তসম্মত ওজর অবস্থায় পূর্ণ ফরজ পয়েন্ট
            (ফজর ১৫, বাকি ৩) পান। লিডারবোর্ডে বোনদের প্রাইভেসি রক্ষায় অন্যদের
            কাছে আসল নাম গোপন রাখা হয়।
          </p>
        </div>
      </div>
    </DialogShell>
  );
}
