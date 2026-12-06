"use client";

import { BookOpen, Flame, ShieldCheck, Sparkles, Sunrise } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";
import { MAX_DAILY_POINTS } from "@/types/amal";
import { DialogShell } from "@/components/ui";

interface ScoringGuideModalProps {
  onClose: () => void;
}

export function ScoringGuideModal({ onClose }: ScoringGuideModalProps) {
  return (
    <DialogShell
      title={`দৈনিক ${toBanglaNumber(MAX_DAILY_POINTS)} পয়েন্টের হিসাব ও নিয়মাবলি`}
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
            <li>• জামাতে আদায় (ওয়াক্তের মধ্যে): +১৫ পয়েন্ট</li>
            <li>• সময়মতো আদায় (ওয়াক্তের মধ্যে একাকী): +১০ পয়েন্ট</li>
            <li>• কাজা আদায় (ওয়াক্ত পার হলে): +৫ পয়েন্ট</li>
            <li>• সুন্নত (২ রাকাত): +৫ পয়েন্ট</li>
          </ul>
        </div>

        <div className="rounded-xl border border-border bg-surface-2 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-semibold text-text">
              <Sparkles className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              ২. বাকি ৪ ওয়াক্ত (যোহর, আসর, মাগরিব, এশা)
            </span>
            <span className="shrink-0 whitespace-nowrap rounded-full bg-accent-soft px-2.5 py-0.5 text-[12px] font-semibold text-accent">
              ৫ × ৩ + ৬ = ২১ পয়েন্ট
            </span>
          </div>
          <ul className="mt-2 space-y-1 text-[13px] text-muted">
            <li>• জামাতে আদায় (ওয়াক্তের মধ্যে): +৩ পয়েন্ট</li>
            <li>• সময়মতো আদায় (ওয়াক্তের মধ্যে একাকী): +২ পয়েন্ট</li>
            <li>• কাজা আদায় (ওয়াক্ত পার হলে): +১ পয়েন্ট</li>
            <li>• প্রতি ওয়াক্তে সুন্নত: +২ পয়েন্ট</li>
            <li>• এশার পর বিতর নামাজ: +১ পয়েন্ট (শুধু এশা ওয়াক্তে)</li>
          </ul>
        </div>

        <div className="rounded-xl border border-accent-line bg-surface p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-text">
            <Flame className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            ৩. ফজরের স্ট্রিক (ধারাবাহিকতা) কীভাবে গণনা হয়?
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            প্রতিদিন ভোরে ওয়াক্তের মধ্যে ঘুম থেকে উঠে ফজর পড়ার অভ্যাস গড়াই আমাদের মূল
            লক্ষ্য। তাই <strong className="text-text">কেবল জামাতে বা সময়মতো (ওয়াক্তের মধ্যে)</strong>{" "}
            ফজর আদায় করলেই ফজরের স্ট্রিক (যেমন টানা ৩ দিন, ৭ দিন ফজর) যুক্ত হবে।
            ফজর কাজা পড়লে আপনি দৈনিক মুহাসাবায় কাজার (+৫) পয়েন্ট ঠিকই পাবেন, তবে
            কাজা নামাজ ফজরের স্ট্রিকে গণনা করা হবে না।
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface-2 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-semibold text-text">
              <BookOpen className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              ৪. অন্যান্য আমল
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
            <strong className="text-text">বোনদের, পূর্বের দিন ও প্রাইভেসি নিয়ম:</strong>{" "}
            মহিলা সদস্যদের জন্য জামাত আবশ্যক না হওয়ায় সময়মতো (ওয়াক্তের মধ্যে)
            পড়লেই পূর্ণ ফরজ পয়েন্ট (ফজর ১৫, বাকি ৩) যুক্ত হয়। শরীয়তসম্মত ওজরের
            দিনগুলোতে শুধু বোনদের স্ক্রিনে <strong className="text-text">ওজর</strong>{" "}
            অপশন থাকে—এতে ফজরের ফরজ সমান পয়েন্ট (১৫ ও ৩) থাকলেও ফজরের স্ট্রিক
            ভাঙবে না, আবার কৃত্রিমভাবে বাড়বেও না (বিরতি হিসেবে অটুট থাকবে)।
            ভুলে গেলে উপরের তারিখ তালিকা থেকে আগের ও পূর্বের দিনের আমলও যেকোনো
            সময় আপডেট করা যায়। প্রাইভেসি রক্ষায় লিডারবোর্ডে অন্য সবার আসল নাম গোপন রাখা হয়।
          </p>
        </div>
      </div>
    </DialogShell>
  );
}
