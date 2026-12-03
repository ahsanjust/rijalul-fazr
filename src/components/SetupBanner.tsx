"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, ChevronDown } from "lucide-react";
import { SmoothCollapse } from "@/components/ui";

export function SetupBanner() {
  const [open, setOpen] = useState(false);

  return (
    <div className="notice notice-warning mb-4" role="status">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="setup-banner-details"
        className="flex min-h-11 w-full items-center justify-between gap-2 text-left font-semibold"
      >
        <span className="flex items-center gap-2">
          <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          Supabase সংযোগ প্রয়োজন · সেটআপ নির্দেশনা
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-300 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      <SmoothCollapse open={open} id="setup-banner-details">
        <div className="space-y-2 pt-3">
          <p>অ্যাকাউন্টে নামাজের হিসাব সংরক্ষণ করতে ডাটাবেজ সংযোগ করুন।</p>
          <p>
            <code>.env.local</code> ফাইলে <code>NEXT_PUBLIC_SUPABASE_URL</code> এবং{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> বসান, তারপর{" "}
            <code>supabase/schema.sql</code> রান করুন।
          </p>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4"
          >
            হোমপেজে ফিরে যান
          </Link>
        </div>
      </SmoothCollapse>
    </div>
  );
}
